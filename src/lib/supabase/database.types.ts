export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "17.2";
  };
  graphql_public: {
    Tables: {
      [_ in never]: never;
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      graphql: {
        Args: {
          extensions?: Json;
          operationName?: string;
          query?: string;
          variables?: Json;
        };
        Returns: Json;
      };
    };
    Enums: {
      [_ in never]: never;
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
  public: {
    Tables: {
      blocks: {
        Row: {
          blocked_id: string;
          created_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          blocked_id: string;
          created_at?: string;
          user_id: string;
        };
        Update: {
          blocked_id?: string;
          created_at?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "blocks_blocked_id_fkey";
            columns: ["blocked_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["user_id"];
          },
          {
            foreignKeyName: "blocks_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["user_id"];
          },
        ];
      };
      days: {
        Row: {
          closed_at: string | null;
          day_date: string;
          gate_status: string | null;
          mode: string;
          points: number;
          sleep_status: string;
          slots_done: number;
          slots_total: number;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          closed_at?: string | null;
          day_date: string;
          gate_status?: string | null;
          mode?: string;
          points?: number;
          sleep_status?: string;
          slots_done?: number;
          slots_total?: number;
          user_id: string;
        };
        Update: {
          closed_at?: string | null;
          day_date?: string;
          gate_status?: string | null;
          mode?: string;
          points?: number;
          sleep_status?: string;
          slots_done?: number;
          slots_total?: number;
          user_id?: string;
        };
        Relationships: [];
      };
      emergency_unlocks: {
        Row: {
          at: string;
          cost_bank_minutes: number;
          cost_streak: number;
          day_date: string;
          granted_minutes: number;
          id: string;
          reason: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          at?: string;
          cost_bank_minutes?: number;
          cost_streak?: number;
          day_date: string;
          granted_minutes: number;
          id?: string;
          reason: string;
          user_id: string;
        };
        Update: {
          at?: string;
          cost_bank_minutes?: number;
          cost_streak?: number;
          day_date?: string;
          granted_minutes?: number;
          id?: string;
          reason?: string;
          user_id?: string;
        };
        Relationships: [];
      };
      focus_presets: {
        Row: {
          created_at: string;
          id: string;
          minutes: number;
          title: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          id?: string;
          minutes: number;
          title: string;
          user_id: string;
        };
        Update: {
          created_at?: string;
          id?: string;
          minutes?: number;
          title?: string;
          user_id?: string;
        };
        Relationships: [];
      };
      focus_sessions: {
        Row: {
          active_seconds: number;
          day_date: string;
          distractions: string[];
          ended_at: string | null;
          id: string;
          manual: boolean;
          planned_minutes: number | null;
          resumed_at: string | null;
          started_at: string;
          task_id: string | null;
          title: string | null;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          active_seconds?: number;
          day_date: string;
          distractions?: string[];
          ended_at?: string | null;
          id?: string;
          manual?: boolean;
          planned_minutes?: number | null;
          resumed_at?: string | null;
          started_at: string;
          task_id?: string | null;
          title?: string | null;
          user_id: string;
        };
        Update: {
          active_seconds?: number;
          day_date?: string;
          distractions?: string[];
          ended_at?: string | null;
          id?: string;
          manual?: boolean;
          planned_minutes?: number | null;
          resumed_at?: string | null;
          started_at?: string;
          task_id?: string | null;
          title?: string | null;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "focus_sessions_task_id_fkey";
            columns: ["task_id"];
            isOneToOne: false;
            referencedRelation: "focus_tasks";
            referencedColumns: ["id"];
          },
        ];
      };
      focus_tasks: {
        Row: {
          archived_at: string | null;
          carried_from_date: string | null;
          carry_count: number;
          client_done_at: string | null;
          created_at: string;
          day_date: string | null;
          difficulty: string;
          due_time: string | null;
          done_at: string | null;
          done_from: string | null;
          felt: string | null;
          id: string;
          keep_reason: string | null;
          list_id: string | null;
          note: string | null;
          parent_id: string | null;
          pinned: boolean;
          plan: string | null;
          priority: number;
          remind_minutes: number | null;
          reminds: number[];
          repeat: string | null;
          status: string;
          tags: string[];
          title: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          archived_at?: string | null;
          carried_from_date?: string | null;
          carry_count?: number;
          client_done_at?: string | null;
          created_at?: string;
          day_date?: string | null;
          difficulty?: string;
          due_time?: string | null;
          done_at?: string | null;
          done_from?: string | null;
          felt?: string | null;
          id?: string;
          keep_reason?: string | null;
          list_id?: string | null;
          note?: string | null;
          parent_id?: string | null;
          pinned?: boolean;
          plan?: string | null;
          priority?: number;
          remind_minutes?: number | null;
          reminds?: number[];
          repeat?: string | null;
          status?: string;
          tags?: string[];
          title: string;
          user_id: string;
        };
        Update: {
          archived_at?: string | null;
          carried_from_date?: string | null;
          carry_count?: number;
          client_done_at?: string | null;
          created_at?: string;
          day_date?: string | null;
          difficulty?: string;
          due_time?: string | null;
          done_at?: string | null;
          done_from?: string | null;
          felt?: string | null;
          id?: string;
          keep_reason?: string | null;
          list_id?: string | null;
          note?: string | null;
          parent_id?: string | null;
          pinned?: boolean;
          plan?: string | null;
          priority?: number;
          remind_minutes?: number | null;
          reminds?: number[];
          repeat?: string | null;
          status?: string;
          tags?: string[];
          title?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "focus_tasks_list_id_fkey";
            columns: ["list_id"];
            isOneToOne: false;
            referencedRelation: "task_lists";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "focus_tasks_parent_id_fkey";
            columns: ["parent_id"];
            isOneToOne: false;
            referencedRelation: "focus_tasks";
            referencedColumns: ["id"];
          },
        ];
      };
      game_bank: {
        Row: {
          day_date: string;
          granted_minutes: number;
          id: string;
          source: string;
          used_minutes: number;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          day_date: string;
          granted_minutes: number;
          id?: string;
          source?: string;
          used_minutes?: number;
          user_id: string;
        };
        Update: {
          day_date?: string;
          granted_minutes?: number;
          id?: string;
          source?: string;
          used_minutes?: number;
          user_id?: string;
        };
        Relationships: [];
      };
      friendships: {
        Row: {
          accepted_at: string | null;
          created_at: string;
          friend_id: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          accepted_at?: string | null;
          created_at?: string;
          friend_id: string;
          user_id: string;
        };
        Update: {
          accepted_at?: string | null;
          created_at?: string;
          friend_id?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "friendships_friend_id_fkey";
            columns: ["friend_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["user_id"];
          },
          {
            foreignKeyName: "friendships_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["user_id"];
          },
        ];
      };
      game_sessions: {
        Row: {
          bank_id: string;
          ended_at: string | null;
          ended_reason: string | null;
          game: string | null;
          id: string;
          mood_after: number | null;
          motive: string | null;
          planned_minutes: number;
          started_at: string;
          stopped_in_time: boolean | null;
          urge: number | null;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          bank_id: string;
          ended_at?: string | null;
          ended_reason?: string | null;
          game?: string | null;
          id?: string;
          mood_after?: number | null;
          motive?: string | null;
          planned_minutes: number;
          started_at?: string;
          stopped_in_time?: boolean | null;
          urge?: number | null;
          user_id: string;
        };
        Update: {
          bank_id?: string;
          ended_at?: string | null;
          ended_reason?: string | null;
          game?: string | null;
          id?: string;
          mood_after?: number | null;
          motive?: string | null;
          planned_minutes?: number;
          started_at?: string;
          stopped_in_time?: boolean | null;
          urge?: number | null;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "game_sessions_bank_id_fkey";
            columns: ["bank_id"];
            isOneToOne: false;
            referencedRelation: "game_bank";
            referencedColumns: ["id"];
          },
        ];
      };
      grace_days: {
        Row: {
          day_date: string;
          id: string;
          month: string;
          used_for: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          day_date: string;
          id?: string;
          month: string;
          used_for: string;
          user_id: string;
        };
        Update: {
          day_date?: string;
          id?: string;
          month?: string;
          used_for?: string;
          user_id?: string;
        };
        Relationships: [];
      };
      habit_logs: {
        Row: {
          client_done_at: string | null;
          day_date: string;
          done_at: string;
          habit_id: string;
          id: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          client_done_at?: string | null;
          day_date: string;
          done_at?: string;
          habit_id: string;
          id?: string;
          user_id: string;
        };
        Update: {
          client_done_at?: string | null;
          day_date?: string;
          done_at?: string;
          habit_id?: string;
          id?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "habit_logs_habit_id_user_id_fkey";
            columns: ["habit_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "habits";
            referencedColumns: ["id", "user_id"];
          },
        ];
      };
      habit_invites: {
        Row: { created_at: string; from_id: string; habit_id: string; user_id: string };
        ComputedFields: never;
        Insert: { created_at?: string; from_id: string; habit_id: string; user_id: string };
        Update: { created_at?: string; from_id?: string; habit_id?: string; user_id?: string };
        Relationships: [];
      };
      habit_amounts: {
        Row: { amount: number; day_date: string; habit_id: string; user_id: string };
        ComputedFields: never;
        Insert: { amount: number; day_date: string; habit_id: string; user_id: string };
        Update: { amount?: number; day_date?: string; habit_id?: string; user_id?: string };
        Relationships: [];
      };
      habit_notes: {
        Row: { day_date: string; habit_id: string; note: string; user_id: string };
        ComputedFields: never;
        Insert: { day_date: string; habit_id: string; note: string; user_id: string };
        Update: { day_date?: string; habit_id?: string; note?: string; user_id?: string };
        Relationships: [];
      };
      habit_skips: {
        Row: { day_date: string; habit_id: string; user_id: string };
        ComputedFields: never;
        Insert: { day_date: string; habit_id: string; user_id: string };
        Update: { day_date?: string; habit_id?: string; user_id?: string };
        Relationships: [];
      };
      habits: {
        Row: {
          active: boolean;
          bonus_eligible: boolean;
          circle_id: string | null;
          created_at: string;
          color: string | null;
          emoji: string | null;
          part: string | null;
          ends_on: string | null;
          id: string;
          link: string | null;
          name: string;
          remind_at: string | null;
          remind_times: string[];
          restarted_at: string | null;
          schedule: Json | null;
          sort_order: number;
          starts_on: string | null;
          user_id: string;
          weekdays: number[] | null;
          goal: number | null;
          unit: string | null;
          step: number;
        };
        ComputedFields: never;
        Insert: {
          active?: boolean;
          bonus_eligible?: boolean;
          circle_id?: string | null;
          created_at?: string;
          color?: string | null;
          emoji?: string | null;
          part?: string | null;
          ends_on?: string | null;
          id?: string;
          link?: string | null;
          name: string;
          remind_at?: string | null;
          remind_times?: string[];
          restarted_at?: string | null;
          schedule?: Json | null;
          sort_order?: number;
          starts_on?: string | null;
          user_id: string;
          weekdays?: number[] | null;
          goal?: number | null;
          unit?: string | null;
          step?: number;
        };
        Update: {
          active?: boolean;
          bonus_eligible?: boolean;
          circle_id?: string | null;
          created_at?: string;
          color?: string | null;
          emoji?: string | null;
          part?: string | null;
          ends_on?: string | null;
          id?: string;
          link?: string | null;
          name?: string;
          remind_at?: string | null;
          remind_times?: string[];
          restarted_at?: string | null;
          schedule?: Json | null;
          sort_order?: number;
          starts_on?: string | null;
          user_id?: string;
          weekdays?: number[] | null;
          goal?: number | null;
          unit?: string | null;
          step?: number;
        };
        Relationships: [];
      };
      list_folders: {
        Row: {
          created_at: string;
          emoji: string | null;
          color: string | null;
          id: string;
          title: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          emoji?: string | null;
          color?: string | null;
          id?: string;
          title: string;
          user_id: string;
        };
        Update: {
          created_at?: string;
          emoji?: string | null;
          color?: string | null;
          id?: string;
          title?: string;
          user_id?: string;
        };
        Relationships: [];
      };
      notification_log: {
        Row: {
          body: string;
          day_date: string;
          id: string;
          kind: string;
          sent_at: string;
          session_id: string | null;
          title: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          body?: string;
          day_date: string;
          id?: string;
          kind: string;
          sent_at?: string;
          session_id?: string | null;
          title?: string;
          user_id: string;
        };
        Update: {
          body?: string;
          day_date?: string;
          id?: string;
          kind?: string;
          sent_at?: string;
          session_id?: string | null;
          title?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "notification_log_session_id_fkey";
            columns: ["session_id"];
            isOneToOne: false;
            referencedRelation: "game_sessions";
            referencedColumns: ["id"];
          },
        ];
      };
      post_comments: {
        Row: {
          created_at: string;
          hidden_at: string | null;
          id: string;
          post_id: string;
          text: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          hidden_at?: string | null;
          id?: string;
          post_id: string;
          text: string;
          user_id: string;
        };
        Update: {
          created_at?: string;
          hidden_at?: string | null;
          id?: string;
          post_id?: string;
          text?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "post_comments_post_id_fkey";
            columns: ["post_id"];
            isOneToOne: false;
            referencedRelation: "posts";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "post_comments_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["user_id"];
          },
        ];
      };
      post_likes: {
        Row: {
          created_at: string;
          post_id: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          post_id: string;
          user_id: string;
        };
        Update: {
          created_at?: string;
          post_id?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "post_likes_post_id_fkey";
            columns: ["post_id"];
            isOneToOne: false;
            referencedRelation: "posts";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "post_likes_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["user_id"];
          },
        ];
      };
      posts: {
        Row: {
          created_at: string;
          hidden_at: string | null;
          id: string;
          share: Json | null;
          text: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          hidden_at?: string | null;
          id?: string;
          share?: Json | null;
          text?: string;
          user_id: string;
        };
        Update: {
          created_at?: string;
          hidden_at?: string | null;
          id?: string;
          share?: Json | null;
          text?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "posts_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["user_id"];
          },
        ];
      };
      profiles: {
        Row: {
          in_rating: boolean;
          photo: string | null;
          api_token_hash: string | null;
          bio: string | null;
          locale: string | null;
          created_at: string;
          day_close_time: string;
          emoji: string | null;
          name: string;
          timezone: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          in_rating?: boolean;
          photo?: string | null;
          api_token_hash?: string | null;
          bio?: string | null;
          locale?: string | null;
          created_at?: string;
          day_close_time?: string;
          emoji?: string | null;
          name?: string;
          timezone?: string;
          user_id: string;
        };
        Update: {
          in_rating?: boolean;
          photo?: string | null;
          api_token_hash?: string | null;
          bio?: string | null;
          locale?: string | null;
          created_at?: string;
          day_close_time?: string;
          emoji?: string | null;
          name?: string;
          timezone?: string;
          user_id?: string;
        };
        Relationships: [];
      };
      push_subscriptions: {
        Row: {
          created_at: string;
          device_label: string | null;
          endpoint: string;
          id: string;
          keys: NonNullable<Json>;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          device_label?: string | null;
          endpoint: string;
          id?: string;
          keys: NonNullable<Json>;
          user_id: string;
        };
        Update: {
          created_at?: string;
          device_label?: string | null;
          endpoint?: string;
          id?: string;
          keys?: NonNullable<Json>;
          user_id?: string;
        };
        Relationships: [];
      };
      reports: {
        Row: {
          author_id: string | null;
          created_at: string;
          id: string;
          kind: string;
          target_id: string;
          text: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          author_id?: string | null;
          created_at?: string;
          id?: string;
          kind: string;
          target_id: string;
          text: string;
          user_id: string;
        };
        Update: {
          author_id?: string | null;
          created_at?: string;
          id?: string;
          kind?: string;
          target_id?: string;
          text?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "reports_author_id_fkey";
            columns: ["author_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["user_id"];
          },
          {
            foreignKeyName: "reports_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["user_id"];
          },
        ];
      };
      settings: {
        Row: {
          ask_points: boolean;
          favorite_games: string[];
          habits_in_today: boolean;
          mode_in_today: boolean;
          date_in_today: boolean;
          mobile_tabs: string[];
          goal_view: string;
          look: string;
          theme: string;
          accent: string | null;
          palette: string;
          colors: Json;
          notify: Json;
          day_plan: number;
          points_mode: string;
          privacy: Json;
          sidebar: Json;
          sleep_plan: Json;
          sleep_tuned: boolean;
          emergency_bank_cost_percent: number;
          emergency_limit_minutes: number;
          emergency_monthly_limit: number;
          emergency_resets_streak: boolean;
          grace_monthly_limit: number;
          habit_bonus_minutes: number;
          min_sleep_minutes: number;
          minutes_per_point: number;
          penalty_enabled: boolean;
          penalty_limit_minutes: number;
          sick_day_grants_bank: boolean;
          tasks_lock_time: string;
          updated_at: string;
          urge_plan: string;
          user_id: string;
          weekday_bed_end: string;
          weekday_bed_start: string;
          weekday_limit_minutes: number;
          weekday_wake_end: string;
          weekday_wake_start: string;
          weekend_bed_end: string;
          weekend_bed_start: string;
          weekend_limit_minutes: number;
          weekend_wake_end: string;
          weekend_wake_start: string;
        };
        ComputedFields: never;
        Insert: {
          ask_points?: boolean;
          favorite_games?: string[];
          habits_in_today?: boolean;
          mode_in_today?: boolean;
          date_in_today?: boolean;
          mobile_tabs?: string[];
          goal_view?: string;
          look?: string;
          theme?: string;
          accent?: string | null;
          palette?: string;
          colors?: Json;
          notify?: Json;
          day_plan?: number;
          points_mode?: string;
          privacy?: Json;
          sidebar?: Json;
          sleep_plan?: Json;
          sleep_tuned?: boolean;
          emergency_bank_cost_percent?: number;
          emergency_limit_minutes?: number;
          emergency_monthly_limit?: number;
          emergency_resets_streak?: boolean;
          grace_monthly_limit?: number;
          habit_bonus_minutes?: number;
          min_sleep_minutes?: number;
          minutes_per_point?: number;
          penalty_enabled?: boolean;
          penalty_limit_minutes?: number;
          sick_day_grants_bank?: boolean;
          tasks_lock_time?: string;
          updated_at?: string;
          urge_plan?: string;
          user_id: string;
          weekday_bed_end?: string;
          weekday_bed_start?: string;
          weekday_limit_minutes?: number;
          weekday_wake_end?: string;
          weekday_wake_start?: string;
          weekend_bed_end?: string;
          weekend_bed_start?: string;
          weekend_limit_minutes?: number;
          weekend_wake_end?: string;
          weekend_wake_start?: string;
        };
        Update: {
          ask_points?: boolean;
          favorite_games?: string[];
          habits_in_today?: boolean;
          mode_in_today?: boolean;
          date_in_today?: boolean;
          mobile_tabs?: string[];
          goal_view?: string;
          look?: string;
          theme?: string;
          accent?: string | null;
          palette?: string;
          colors?: Json;
          notify?: Json;
          day_plan?: number;
          points_mode?: string;
          privacy?: Json;
          sidebar?: Json;
          sleep_plan?: Json;
          sleep_tuned?: boolean;
          emergency_bank_cost_percent?: number;
          emergency_limit_minutes?: number;
          emergency_monthly_limit?: number;
          emergency_resets_streak?: boolean;
          grace_monthly_limit?: number;
          habit_bonus_minutes?: number;
          min_sleep_minutes?: number;
          minutes_per_point?: number;
          penalty_enabled?: boolean;
          penalty_limit_minutes?: number;
          sick_day_grants_bank?: boolean;
          tasks_lock_time?: string;
          updated_at?: string;
          urge_plan?: string;
          user_id?: string;
          weekday_bed_end?: string;
          weekday_bed_start?: string;
          weekday_limit_minutes?: number;
          weekday_wake_end?: string;
          weekday_wake_start?: string;
          weekend_bed_end?: string;
          weekend_bed_start?: string;
          weekend_limit_minutes?: number;
          weekend_wake_end?: string;
          weekend_wake_start?: string;
        };
        Relationships: [];
      };
      sleep_logs: {
        Row: {
          bed_marked_at: string | null;
          bedtime_at: string | null;
          day_date: string;
          duration_minutes: number | null;
          id: string;
          source: string;
          status: string;
          user_id: string;
          wake_at: string | null;
        };
        ComputedFields: never;
        Insert: {
          bed_marked_at?: string | null;
          bedtime_at?: string | null;
          day_date: string;
          duration_minutes?: number | null;
          id?: string;
          source?: string;
          status?: string;
          user_id: string;
          wake_at?: string | null;
        };
        Update: {
          bed_marked_at?: string | null;
          bedtime_at?: string | null;
          day_date?: string;
          duration_minutes?: number | null;
          id?: string;
          source?: string;
          status?: string;
          user_id?: string;
          wake_at?: string | null;
        };
        Relationships: [];
      };
      streaks: {
        Row: {
          best: number;
          current: number;
          habit_id: string | null;
          id: string;
          kind: string;
          last_day: string | null;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          best?: number;
          current?: number;
          habit_id?: string | null;
          id?: string;
          kind: string;
          last_day?: string | null;
          user_id: string;
        };
        Update: {
          best?: number;
          current?: number;
          habit_id?: string | null;
          id?: string;
          kind?: string;
          last_day?: string | null;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "streaks_habit_id_user_id_fkey";
            columns: ["habit_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "habits";
            referencedColumns: ["id", "user_id"];
          },
        ];
      };
      task_lists: {
        Row: {
          created_at: string;
          emoji: string | null;
          color: string | null;
          folder_id: string | null;
          id: string;
          title: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          emoji?: string | null;
          color?: string | null;
          folder_id?: string | null;
          id?: string;
          title: string;
          user_id: string;
        };
        Update: {
          created_at?: string;
          emoji?: string | null;
          color?: string | null;
          folder_id?: string | null;
          id?: string;
          title?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "task_lists_folder_id_fkey";
            columns: ["folder_id"];
            isOneToOne: false;
            referencedRelation: "list_folders";
            referencedColumns: ["id"];
          },
        ];
      };
      urges: {
        Row: {
          action: string;
          at: string;
          day_date: string;
          id: string;
          intensity: number;
          intensity_after: number | null;
          motive: string | null;
          resisted: boolean;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          action: string;
          at?: string;
          day_date: string;
          id?: string;
          intensity: number;
          intensity_after?: number | null;
          motive?: string | null;
          resisted: boolean;
          user_id: string;
        };
        Update: {
          action?: string;
          at?: string;
          day_date?: string;
          id?: string;
          intensity?: number;
          intensity_after?: number | null;
          motive?: string | null;
          resisted?: boolean;
          user_id?: string;
        };
        Relationships: [];
      };
      weekend_bank: {
        Row: {
          balance_minutes: number;
          reset_day: string | null;
          updated_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          balance_minutes?: number;
          reset_day?: string | null;
          updated_at?: string;
          user_id: string;
        };
        Update: {
          balance_minutes?: number;
          reset_day?: string | null;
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
      add_comment: {
        Args: { p_id: string; p_post: string; p_text: string; p_user: string };
        Returns: string;
      };
      add_post: {
        Args: { p_id: string; p_share: Json; p_text: string; p_user: string };
        Returns: string;
      };
      can_see: {
        Args: { p_author: string; p_viewer: string };
        Returns: boolean;
      };
      carry_over_tasks: {
        Args: { p_today: string; p_user_id: string };
        Returns: undefined;
      };
      close_day: {
        Args: {
          p_bank_minutes: number;
          p_bank_reset_day: string;
          p_day: Json;
          p_day_date: string;
          p_now: string;
          p_streaks: Json;
          p_user_id: string;
        };
        Returns: undefined;
      };
      comments_of: {
        Args: { p_post: string; p_viewer: string };
        Returns: {
          author_emoji: string;
          author_id: string;
          author_name: string;
          author_photo: string;
          created_at: string;
          id: string;
          text: string;
        }[];
      };
      emergency_unlock: {
        Args: {
          p_bank_cost_percent: number;
          p_day_date: string;
          p_granted_minutes: number;
          p_monthly_limit: number;
          p_now: string;
          p_reason: string;
          p_resets_streak: boolean;
          p_user_id: string;
        };
        Returns: boolean;
      };
      feed: {
        Args: {
          p_author?: string;
          p_before?: string;
          p_post?: string;
          p_viewer: string;
        };
        Returns: {
          author_emoji: string;
          author_id: string;
          author_name: string;
          author_photo: string;
          comments: number;
          created_at: string;
          hidden: boolean;
          id: string;
          liked: boolean;
          likes: number;
          share: Json;
          text: string;
        }[];
      };
      finish_game_session: {
        Args: { p_manual: boolean; p_now: string; p_user_id: string };
        Returns: undefined;
      };
      is_confirmed: { Args: { p_user: string }; Returns: boolean };
      people: {
        Args: { p_person?: string; p_query?: string; p_viewer: string };
        Returns: {
          bio: string;
          blocked: boolean;
          friend: string;
          emoji: string;
          id: string;
          name: string;
          photo: string;
        }[];
      };
      rating: {
        Args: { p_days?: number; p_friends?: boolean; p_viewer: string };
        Returns: {
          emoji: string;
          id: string;
          name: string;
          photo: string;
          place: number;
          points: number;
          streak: number;
        }[];
      };
      streak_feed: {
        Args: { p_viewer: string };
        Returns: {
          days: number;
          kind: string;
          emoji: string;
          id: string;
          name: string;
          photo: string;
        }[];
      };
      habit_partners: {
        Args: { p_day: string; p_viewer: string };
        Returns: {
          habit_id: string;
          id: string;
          name: string;
          emoji: string;
          photo: string;
          done: boolean;
          streak: number;
        }[];
      };
      habit_invites_of: {
        Args: { p_viewer: string };
        Returns: {
          habit_id: string;
          habit: string;
          id: string;
          name: string;
          emoji: string;
          photo: string;
        }[];
      };
      invite_to_habit: {
        Args: { p_friend: string; p_habit: string; p_user: string };
        Returns: string;
      };
      answer_habit_invite: {
        Args: { p_accept: boolean; p_habit: string; p_new?: string; p_user: string };
        Returns: string;
      };
      friends_of: {
        Args: { p_viewer: string };
        Returns: {
          friend: string;
          emoji: string;
          id: string;
          name: string;
          photo: string;
        }[];
      };
      friend_status: {
        Args: { p_person: string; p_viewer: string };
        Returns: string;
      };
      add_friend: {
        Args: { p_friend: string; p_user: string };
        Returns: string;
      };
      report_content: {
        Args: { p_id: string; p_kind: string; p_user: string };
        Returns: string;
      };
      start_game_session: {
        Args: {
          p_day_date: string;
          p_game: string;
          p_minutes: number;
          p_motive: string;
          p_now: string;
          p_source: string;
          p_urge: number;
          p_user_id: string;
        };
        Returns: undefined;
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
  graphql_public: {
    Enums: {},
  },
  public: {
    Enums: {},
  },
} as const;
