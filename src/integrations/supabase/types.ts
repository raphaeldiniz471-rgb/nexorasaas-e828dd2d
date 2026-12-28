export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.5"
  }
  public: {
    Tables: {
      ads_connections: {
        Row: {
          access_token: string | null
          account_id: string | null
          account_name: string | null
          created_at: string
          expires_at: string | null
          id: string
          metadata: NonNullable<Json>
          provider: string
          refresh_token: string | null
          scope: string | null
          status: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          access_token?: string | null
          account_id?: string | null
          account_name?: string | null
          created_at?: string
          expires_at?: string | null
          id?: string
          metadata?: NonNullable<Json>
          provider: string
          refresh_token?: string | null
          scope?: string | null
          status?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          access_token?: string | null
          account_id?: string | null
          account_name?: string | null
          created_at?: string
          expires_at?: string | null
          id?: string
          metadata?: NonNullable<Json>
          provider?: string
          refresh_token?: string | null
          scope?: string | null
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      ads_oauth_states: {
        Row: {
          code_verifier: string | null
          created_at: string
          provider: string
          redirect_to: string | null
          state: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          code_verifier?: string | null
          created_at?: string
          provider: string
          redirect_to?: string | null
          state: string
          user_id: string
        }
        Update: {
          code_verifier?: string | null
          created_at?: string
          provider?: string
          redirect_to?: string | null
          state?: string
          user_id?: string
        }
        Relationships: []
      }
      affiliate_admins: {
        Row: {
          active: boolean
          commission_rate: number
          created_at: string
          display_name: string | null
          email: string
          id: string
          suspended: boolean
          under_review: boolean
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          commission_rate?: number
          created_at?: string
          display_name?: string | null
          email: string
          id?: string
          suspended?: boolean
          under_review?: boolean
          updated_at?: string
          user_id: string
        }
        Update: {
          active?: boolean
          commission_rate?: number
          created_at?: string
          display_name?: string | null
          email?: string
          id?: string
          suspended?: boolean
          under_review?: boolean
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      affiliate_audit_logs: {
        Row: {
          action: string
          actor_id: string | null
          affiliate_id: string | null
          created_at: string
          entity_id: string | null
          entity_type: string | null
          id: string
          metadata: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_id?: string | null
          affiliate_id?: string | null
          created_at?: string
          entity_id?: string | null
          entity_type?: string | null
          id?: string
          metadata?: NonNullable<Json>
        }
        Update: {
          action?: string
          actor_id?: string | null
          affiliate_id?: string | null
          created_at?: string
          entity_id?: string | null
          entity_type?: string | null
          id?: string
          metadata?: NonNullable<Json>
        }
        Relationships: [
          {
            foreignKeyName: "affiliate_audit_logs_affiliate_id_fkey"
            columns: ["affiliate_id"]
            isOneToOne: false
            referencedRelation: "affiliate_admins"
            referencedColumns: ["id"]
          },
        ]
      }
      affiliate_conversions: {
        Row: {
          affiliate_id: string
          approved_at: string | null
          commission_amount_cents: number
          conversion_date: string
          created_at: string
          customer_reference: string
          id: string
          matched_transaction_id: string | null
          period: string
          plan_id: string
          rejected_at: string | null
          rejection_reason: string | null
          sale_amount_cents: number
          status: Database["public"]["Enums"]["affiliate_conversion_status"]
          submitted_at: string
          transaction_id: string | null
          transaction_match: boolean
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          affiliate_id: string
          approved_at?: string | null
          commission_amount_cents?: number
          conversion_date?: string
          created_at?: string
          customer_reference: string
          id?: string
          matched_transaction_id?: string | null
          period?: string
          plan_id?: string
          rejected_at?: string | null
          rejection_reason?: string | null
          sale_amount_cents?: number
          status?: Database["public"]["Enums"]["affiliate_conversion_status"]
          submitted_at?: string
          transaction_id?: string | null
          transaction_match?: boolean
          updated_at?: string
        }
        Update: {
          affiliate_id?: string
          approved_at?: string | null
          commission_amount_cents?: number
          conversion_date?: string
          created_at?: string
          customer_reference?: string
          id?: string
          matched_transaction_id?: string | null
          period?: string
          plan_id?: string
          rejected_at?: string | null
          rejection_reason?: string | null
          sale_amount_cents?: number
          status?: Database["public"]["Enums"]["affiliate_conversion_status"]
          submitted_at?: string
          transaction_id?: string | null
          transaction_match?: boolean
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "affiliate_conversions_affiliate_id_fkey"
            columns: ["affiliate_id"]
            isOneToOne: false
            referencedRelation: "affiliate_admins"
            referencedColumns: ["id"]
          },
        ]
      }
      ai_builder_memory: {
        Row: {
          preferences: NonNullable<Json>
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          preferences?: NonNullable<Json>
          updated_at?: string
          user_id: string
        }
        Update: {
          preferences?: NonNullable<Json>
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      ai_builder_messages: {
        Row: {
          content: string
          created_at: string
          id: string
          project_id: string
          role: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          content: string
          created_at?: string
          id?: string
          project_id: string
          role: string
          user_id: string
        }
        Update: {
          content?: string
          created_at?: string
          id?: string
          project_id?: string
          role?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "ai_builder_messages_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "ai_builder_projects"
            referencedColumns: ["id"]
          },
        ]
      }
      ai_builder_projects: {
        Row: {
          architectural_policy_version: number | null
          architecture_plan: Json | null
          architecture_version: number
          assignee_id: string | null
          category: string | null
          conversion_goal: string | null
          cover_image_url: string | null
          created_at: string
          current_version_id: string | null
          deleted_at: string | null
          experience_type: string | null
          folder_id: string | null
          id: string
          intent_lock_active: boolean | null
          is_archived: boolean
          is_favorite: boolean
          legacy_runtime: boolean
          name: string
          needs_revalidation: boolean
          organization_id: string | null
          preview_token: string
          primary_goal: string | null
          published_at: string | null
          published_version_id: string | null
          published_version_number: number | null
          site_state: NonNullable<Json>
          source_prompt: string | null
          status: string | null
          tags: string[]
          updated_at: string
          user_id: string
          workspace_id: string | null
        }
        ComputedFields: never
        Insert: {
          architectural_policy_version?: number | null
          architecture_plan?: Json | null
          architecture_version?: number
          assignee_id?: string | null
          category?: string | null
          conversion_goal?: string | null
          cover_image_url?: string | null
          created_at?: string
          current_version_id?: string | null
          deleted_at?: string | null
          experience_type?: string | null
          folder_id?: string | null
          id?: string
          intent_lock_active?: boolean | null
          is_archived?: boolean
          is_favorite?: boolean
          legacy_runtime?: boolean
          name?: string
          needs_revalidation?: boolean
          organization_id?: string | null
          preview_token?: string
          primary_goal?: string | null
          published_at?: string | null
          published_version_id?: string | null
          published_version_number?: number | null
          site_state?: NonNullable<Json>
          source_prompt?: string | null
          status?: string | null
          tags?: string[]
          updated_at?: string
          user_id: string
          workspace_id?: string | null
        }
        Update: {
          architectural_policy_version?: number | null
          architecture_plan?: Json | null
          architecture_version?: number
          assignee_id?: string | null
          category?: string | null
          conversion_goal?: string | null
          cover_image_url?: string | null
          created_at?: string
          current_version_id?: string | null
          deleted_at?: string | null
          experience_type?: string | null
          folder_id?: string | null
          id?: string
          intent_lock_active?: boolean | null
          is_archived?: boolean
          is_favorite?: boolean
          legacy_runtime?: boolean
          name?: string
          needs_revalidation?: boolean
          organization_id?: string | null
          preview_token?: string
          primary_goal?: string | null
          published_at?: string | null
          published_version_id?: string | null
          published_version_number?: number | null
          site_state?: NonNullable<Json>
          source_prompt?: string | null
          status?: string | null
          tags?: string[]
          updated_at?: string
          user_id?: string
          workspace_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "ai_builder_projects_current_version_fkey"
            columns: ["current_version_id", "id"]
            isOneToOne: false
            referencedRelation: "ai_builder_versions"
            referencedColumns: ["id", "project_id"]
          },
          {
            foreignKeyName: "ai_builder_projects_folder_id_fkey"
            columns: ["folder_id"]
            isOneToOne: false
            referencedRelation: "nx_ws_folders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ai_builder_projects_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ai_builder_projects_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "nx_workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      ai_builder_rate_limits: {
        Row: {
          request_count: number
          user_id: string
          window_started_at: string
        }
        ComputedFields: never
        Insert: {
          request_count?: number
          user_id: string
          window_started_at?: string
        }
        Update: {
          request_count?: number
          user_id?: string
          window_started_at?: string
        }
        Relationships: []
      }
      ai_builder_versions: {
        Row: {
          created_at: string
          html: string
          id: string
          project_id: string
          prompt: string | null
          site_state: Json | null
          user_id: string
          version_number: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          html: string
          id?: string
          project_id: string
          prompt?: string | null
          site_state?: Json | null
          user_id: string
          version_number: number
        }
        Update: {
          created_at?: string
          html?: string
          id?: string
          project_id?: string
          prompt?: string | null
          site_state?: Json | null
          user_id?: string
          version_number?: number
        }
        Relationships: [
          {
            foreignKeyName: "ai_builder_versions_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "ai_builder_projects"
            referencedColumns: ["id"]
          },
        ]
      }
      ai_gateway_calls: {
        Row: {
          attempt: number
          brain: string | null
          cost_credits: number | null
          created_at: string
          error_code: string | null
          flow: string | null
          id: string
          latency_ms: number | null
          model: string
          native: boolean
          provider: string
          quality: number | null
          status: string
          task_type: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          attempt?: number
          brain?: string | null
          cost_credits?: number | null
          created_at?: string
          error_code?: string | null
          flow?: string | null
          id?: string
          latency_ms?: number | null
          model: string
          native?: boolean
          provider: string
          quality?: number | null
          status: string
          task_type: string
          user_id?: string | null
        }
        Update: {
          attempt?: number
          brain?: string | null
          cost_credits?: number | null
          created_at?: string
          error_code?: string | null
          flow?: string | null
          id?: string
          latency_ms?: number | null
          model?: string
          native?: boolean
          provider?: string
          quality?: number | null
          status?: string
          task_type?: string
          user_id?: string | null
        }
        Relationships: []
      }
      ai_image_catalog: {
        Row: {
          created_at: string
          id: string
          kind: string
          path: string
          prompt: string | null
          subject: string
          tags: string[]
          uses: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          kind?: string
          path: string
          prompt?: string | null
          subject: string
          tags?: string[]
          uses?: number
        }
        Update: {
          created_at?: string
          id?: string
          kind?: string
          path?: string
          prompt?: string | null
          subject?: string
          tags?: string[]
          uses?: number
        }
        Relationships: []
      }
      app_end_user_roles: {
        Row: {
          created_at: string
          end_user_id: string
          id: string
          project_id: string
          role: Database["public"]["Enums"]["app_end_role"]
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          end_user_id: string
          id?: string
          project_id: string
          role: Database["public"]["Enums"]["app_end_role"]
        }
        Update: {
          created_at?: string
          end_user_id?: string
          id?: string
          project_id?: string
          role?: Database["public"]["Enums"]["app_end_role"]
        }
        Relationships: [
          {
            foreignKeyName: "app_end_user_roles_end_user_id_project_id_fkey"
            columns: ["end_user_id", "project_id"]
            isOneToOne: false
            referencedRelation: "app_end_users"
            referencedColumns: ["id", "project_id"]
          },
        ]
      }
      app_end_users: {
        Row: {
          avatar_path: string | null
          created_at: string
          email: string
          failed_logins: number
          google_sub: string | null
          id: string
          ip_hash: string | null
          last_login_at: string | null
          locale: string
          locked_until: string | null
          name: string
          password_hash: string | null
          project_id: string
          theme: string
        }
        ComputedFields: never
        Insert: {
          avatar_path?: string | null
          created_at?: string
          email: string
          failed_logins?: number
          google_sub?: string | null
          id?: string
          ip_hash?: string | null
          last_login_at?: string | null
          locale?: string
          locked_until?: string | null
          name: string
          password_hash?: string | null
          project_id: string
          theme?: string
        }
        Update: {
          avatar_path?: string | null
          created_at?: string
          email?: string
          failed_logins?: number
          google_sub?: string | null
          id?: string
          ip_hash?: string | null
          last_login_at?: string | null
          locale?: string
          locked_until?: string | null
          name?: string
          password_hash?: string | null
          project_id?: string
          theme?: string
        }
        Relationships: [
          {
            foreignKeyName: "app_end_users_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "ai_builder_projects"
            referencedColumns: ["id"]
          },
        ]
      }
      application_execution_events: {
        Row: {
          created_at: string
          event: string
          execution_id: string
          id: number
          level: string
          message: string | null
          metadata: NonNullable<Json>
          stage: string
          trace_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          event: string
          execution_id: string
          id?: number
          level?: string
          message?: string | null
          metadata?: NonNullable<Json>
          stage: string
          trace_id: string
        }
        Update: {
          created_at?: string
          event?: string
          execution_id?: string
          id?: number
          level?: string
          message?: string | null
          metadata?: NonNullable<Json>
          stage?: string
          trace_id?: string
        }
        Relationships: []
      }
      application_execution_jobs: {
        Row: {
          application_id: string
          attempt: number
          contract: NonNullable<Json>
          created_at: string
          execution_id: string
          files: NonNullable<Json>
          finished_at: string | null
          id: string
          lease_until: string | null
          project_id: string
          result: Json | null
          started_at: string | null
          status: string
          trace_id: string
          updated_at: string
          user_id: string | null
          worker_id: string | null
        }
        ComputedFields: never
        Insert: {
          application_id: string
          attempt?: number
          contract: NonNullable<Json>
          created_at?: string
          execution_id: string
          files?: NonNullable<Json>
          finished_at?: string | null
          id?: string
          lease_until?: string | null
          project_id: string
          result?: Json | null
          started_at?: string | null
          status?: string
          trace_id: string
          updated_at?: string
          user_id?: string | null
          worker_id?: string | null
        }
        Update: {
          application_id?: string
          attempt?: number
          contract?: NonNullable<Json>
          created_at?: string
          execution_id?: string
          files?: NonNullable<Json>
          finished_at?: string | null
          id?: string
          lease_until?: string | null
          project_id?: string
          result?: Json | null
          started_at?: string | null
          status?: string
          trace_id?: string
          updated_at?: string
          user_id?: string | null
          worker_id?: string | null
        }
        Relationships: []
      }
      application_executions: {
        Row: {
          application_id: string
          attempt: number
          command: string | null
          created_at: string
          diagnostics: NonNullable<Json>
          exit_code: number | null
          finished_at: string | null
          id: string
          project_id: string
          stage: string
          started_at: string
          status: string
          stderr: string | null
          stdout: string | null
          trace_id: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          application_id: string
          attempt?: number
          command?: string | null
          created_at?: string
          diagnostics?: NonNullable<Json>
          exit_code?: number | null
          finished_at?: string | null
          id?: string
          project_id: string
          stage: string
          started_at?: string
          status: string
          stderr?: string | null
          stdout?: string | null
          trace_id: string
          user_id?: string | null
        }
        Update: {
          application_id?: string
          attempt?: number
          command?: string | null
          created_at?: string
          diagnostics?: NonNullable<Json>
          exit_code?: number | null
          finished_at?: string | null
          id?: string
          project_id?: string
          stage?: string
          started_at?: string
          status?: string
          stderr?: string | null
          stdout?: string | null
          trace_id?: string
          user_id?: string | null
        }
        Relationships: []
      }
      application_migrations: {
        Row: {
          application_id: string
          applied_at: string | null
          checksum: string
          created_at: string
          error: string | null
          execution_time: number | null
          id: string
          migration_name: string
          project_id: string | null
          sql_text: string
          status: string
          trace_id: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          application_id: string
          applied_at?: string | null
          checksum: string
          created_at?: string
          error?: string | null
          execution_time?: number | null
          id?: string
          migration_name: string
          project_id?: string | null
          sql_text: string
          status?: string
          trace_id?: string | null
          user_id?: string | null
        }
        Update: {
          application_id?: string
          applied_at?: string | null
          checksum?: string
          created_at?: string
          error?: string | null
          execution_time?: number | null
          id?: string
          migration_name?: string
          project_id?: string | null
          sql_text?: string
          status?: string
          trace_id?: string | null
          user_id?: string | null
        }
        Relationships: []
      }
      appointments: {
        Row: {
          all_day: boolean
          category: string | null
          completed_at: string | null
          created_at: string
          description: string | null
          ends_at: string | null
          id: string
          location: string | null
          priority: string
          starts_at: string
          status: string
          title: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          all_day?: boolean
          category?: string | null
          completed_at?: string | null
          created_at?: string
          description?: string | null
          ends_at?: string | null
          id?: string
          location?: string | null
          priority?: string
          starts_at: string
          status?: string
          title: string
          updated_at?: string
          user_id: string
        }
        Update: {
          all_day?: boolean
          category?: string | null
          completed_at?: string | null
          created_at?: string
          description?: string | null
          ends_at?: string | null
          id?: string
          location?: string | null
          priority?: string
          starts_at?: string
          status?: string
          title?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      architectural_knowledge: {
        Row: {
          category: string
          constraints: Json | null
          created_at: string | null
          description: string | null
          examples: Json | null
          id: string
          intent: Database["public"]["Enums"]["architectural_intent"]
          origin: string | null
          priority: number | null
          rule_level: Database["public"]["Enums"]["architectural_rule_level"]
          rule_name: string
          updated_at: string | null
          version: number
        }
        ComputedFields: never
        Insert: {
          category: string
          constraints?: Json | null
          created_at?: string | null
          description?: string | null
          examples?: Json | null
          id?: string
          intent: Database["public"]["Enums"]["architectural_intent"]
          origin?: string | null
          priority?: number | null
          rule_level: Database["public"]["Enums"]["architectural_rule_level"]
          rule_name: string
          updated_at?: string | null
          version?: number
        }
        Update: {
          category?: string
          constraints?: Json | null
          created_at?: string | null
          description?: string | null
          examples?: Json | null
          id?: string
          intent?: Database["public"]["Enums"]["architectural_intent"]
          origin?: string | null
          priority?: number | null
          rule_level?: Database["public"]["Enums"]["architectural_rule_level"]
          rule_name?: string
          updated_at?: string | null
          version?: number
        }
        Relationships: []
      }
      assistant_activity: {
        Row: {
          action: string
          conversation_id: string | null
          created_at: string
          details: NonNullable<Json>
          entity: string | null
          entity_id: string | null
          id: string
          result: string
          summary: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          action: string
          conversation_id?: string | null
          created_at?: string
          details?: NonNullable<Json>
          entity?: string | null
          entity_id?: string | null
          id?: string
          result?: string
          summary: string
          user_id: string
        }
        Update: {
          action?: string
          conversation_id?: string | null
          created_at?: string
          details?: NonNullable<Json>
          entity?: string | null
          entity_id?: string | null
          id?: string
          result?: string
          summary?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "assistant_activity_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "assistant_conversations"
            referencedColumns: ["id"]
          },
        ]
      }
      assistant_artifacts: {
        Row: {
          content_base64: string
          content_text: string
          conversation_id: string | null
          created_at: string
          filename: string
          id: string
          kind: string
          metadata: NonNullable<Json>
          mime_type: string
          study_plan_id: string | null
          title: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          content_base64: string
          content_text?: string
          conversation_id?: string | null
          created_at?: string
          filename: string
          id?: string
          kind?: string
          metadata?: NonNullable<Json>
          mime_type?: string
          study_plan_id?: string | null
          title: string
          user_id: string
        }
        Update: {
          content_base64?: string
          content_text?: string
          conversation_id?: string | null
          created_at?: string
          filename?: string
          id?: string
          kind?: string
          metadata?: NonNullable<Json>
          mime_type?: string
          study_plan_id?: string | null
          title?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "assistant_artifacts_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "assistant_conversations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "assistant_artifacts_study_plan_id_fkey"
            columns: ["study_plan_id"]
            isOneToOne: false
            referencedRelation: "assistant_study_plans"
            referencedColumns: ["id"]
          },
        ]
      }
      assistant_automation_runs: {
        Row: {
          attempt: number
          automation_id: string
          completed_at: string | null
          created_at: string
          error: string | null
          id: string
          output: string | null
          output_json: NonNullable<Json>
          started_at: string
          status: string
          steps: NonNullable<Json>
          trigger_source: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          attempt?: number
          automation_id: string
          completed_at?: string | null
          created_at?: string
          error?: string | null
          id?: string
          output?: string | null
          output_json?: NonNullable<Json>
          started_at?: string
          status: string
          steps?: NonNullable<Json>
          trigger_source?: string
          user_id: string
        }
        Update: {
          attempt?: number
          automation_id?: string
          completed_at?: string | null
          created_at?: string
          error?: string | null
          id?: string
          output?: string | null
          output_json?: NonNullable<Json>
          started_at?: string
          status?: string
          steps?: NonNullable<Json>
          trigger_source?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "assistant_automation_runs_automation_id_fkey"
            columns: ["automation_id"]
            isOneToOne: false
            referencedRelation: "assistant_automations"
            referencedColumns: ["id"]
          },
        ]
      }
      assistant_automations: {
        Row: {
          action_kind: string
          action_payload: NonNullable<Json>
          automation_kind: string
          created_at: string
          description: string | null
          id: string
          idempotency_key: string | null
          last_error: string | null
          last_run_at: string | null
          last_run_status: string | null
          locked_until: string | null
          max_attempts: number
          name: string
          next_run_at: string | null
          processing_status: string
          required_level: string
          retry_count: number
          retry_delay_minutes: number
          run_at: string | null
          run_time: string
          schedule_kind: string
          status: string
          study_plan_id: string | null
          timezone: string
          trigger_type: string
          updated_at: string
          user_id: string
          weekday: number | null
          workflow_def: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          action_kind: string
          action_payload?: NonNullable<Json>
          automation_kind?: string
          created_at?: string
          description?: string | null
          id?: string
          idempotency_key?: string | null
          last_error?: string | null
          last_run_at?: string | null
          last_run_status?: string | null
          locked_until?: string | null
          max_attempts?: number
          name: string
          next_run_at?: string | null
          processing_status?: string
          required_level?: string
          retry_count?: number
          retry_delay_minutes?: number
          run_at?: string | null
          run_time?: string
          schedule_kind?: string
          status?: string
          study_plan_id?: string | null
          timezone?: string
          trigger_type?: string
          updated_at?: string
          user_id: string
          weekday?: number | null
          workflow_def?: NonNullable<Json>
        }
        Update: {
          action_kind?: string
          action_payload?: NonNullable<Json>
          automation_kind?: string
          created_at?: string
          description?: string | null
          id?: string
          idempotency_key?: string | null
          last_error?: string | null
          last_run_at?: string | null
          last_run_status?: string | null
          locked_until?: string | null
          max_attempts?: number
          name?: string
          next_run_at?: string | null
          processing_status?: string
          required_level?: string
          retry_count?: number
          retry_delay_minutes?: number
          run_at?: string | null
          run_time?: string
          schedule_kind?: string
          status?: string
          study_plan_id?: string | null
          timezone?: string
          trigger_type?: string
          updated_at?: string
          user_id?: string
          weekday?: number | null
          workflow_def?: NonNullable<Json>
        }
        Relationships: [
          {
            foreignKeyName: "assistant_automations_study_plan_id_fkey"
            columns: ["study_plan_id"]
            isOneToOne: false
            referencedRelation: "assistant_study_plans"
            referencedColumns: ["id"]
          },
        ]
      }
      assistant_conversations: {
        Row: {
          archived: boolean
          created_at: string
          id: string
          last_message_at: string
          title: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          archived?: boolean
          created_at?: string
          id?: string
          last_message_at?: string
          title?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          archived?: boolean
          created_at?: string
          id?: string
          last_message_at?: string
          title?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      assistant_knowledge: {
        Row: {
          category: string
          content: string
          created_at: string
          created_by: string | null
          id: string
          source: string | null
          status: string
          tags: string[]
          title: string
          updated_at: string
          version: number
          visibility: string
        }
        ComputedFields: never
        Insert: {
          category?: string
          content: string
          created_at?: string
          created_by?: string | null
          id?: string
          source?: string | null
          status?: string
          tags?: string[]
          title: string
          updated_at?: string
          version?: number
          visibility?: string
        }
        Update: {
          category?: string
          content?: string
          created_at?: string
          created_by?: string | null
          id?: string
          source?: string | null
          status?: string
          tags?: string[]
          title?: string
          updated_at?: string
          version?: number
          visibility?: string
        }
        Relationships: []
      }
      assistant_memories: {
        Row: {
          category: string
          created_at: string
          id: string
          key: string
          pinned: boolean
          source: string
          updated_at: string
          user_id: string
          value: string
        }
        ComputedFields: never
        Insert: {
          category?: string
          created_at?: string
          id?: string
          key: string
          pinned?: boolean
          source?: string
          updated_at?: string
          user_id: string
          value: string
        }
        Update: {
          category?: string
          created_at?: string
          id?: string
          key?: string
          pinned?: boolean
          source?: string
          updated_at?: string
          user_id?: string
          value?: string
        }
        Relationships: []
      }
      assistant_messages: {
        Row: {
          actions: NonNullable<Json>
          content: string
          conversation_id: string
          created_at: string
          id: string
          metadata: NonNullable<Json>
          role: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          actions?: NonNullable<Json>
          content?: string
          conversation_id: string
          created_at?: string
          id?: string
          metadata?: NonNullable<Json>
          role: string
          user_id: string
        }
        Update: {
          actions?: NonNullable<Json>
          content?: string
          conversation_id?: string
          created_at?: string
          id?: string
          metadata?: NonNullable<Json>
          role?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "assistant_messages_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "assistant_conversations"
            referencedColumns: ["id"]
          },
        ]
      }
      assistant_quality_events: {
        Row: {
          answer_strategy: string
          block_reasons: string[]
          blocked: boolean
          clarification_asked: boolean
          created_at: string
          fact_count: number
          id: string
          inherited_context: string[]
          intent: string
          missing_data: string[]
          regenerated: boolean
          required_data: string[]
          sources_used: string[]
          user_correction: boolean
          user_id: string
        }
        ComputedFields: never
        Insert: {
          answer_strategy?: string
          block_reasons?: string[]
          blocked?: boolean
          clarification_asked?: boolean
          created_at?: string
          fact_count?: number
          id?: string
          inherited_context?: string[]
          intent: string
          missing_data?: string[]
          regenerated?: boolean
          required_data?: string[]
          sources_used?: string[]
          user_correction?: boolean
          user_id: string
        }
        Update: {
          answer_strategy?: string
          block_reasons?: string[]
          blocked?: boolean
          clarification_asked?: boolean
          created_at?: string
          fact_count?: number
          id?: string
          inherited_context?: string[]
          intent?: string
          missing_data?: string[]
          regenerated?: boolean
          required_data?: string[]
          sources_used?: string[]
          user_correction?: boolean
          user_id?: string
        }
        Relationships: []
      }
      assistant_study_items: {
        Row: {
          content: string
          created_at: string
          id: string
          kind: string
          metadata: NonNullable<Json>
          scheduled_at: string | null
          status: string
          study_plan_id: string
          title: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          content?: string
          created_at?: string
          id?: string
          kind?: string
          metadata?: NonNullable<Json>
          scheduled_at?: string | null
          status?: string
          study_plan_id: string
          title: string
          updated_at?: string
          user_id: string
        }
        Update: {
          content?: string
          created_at?: string
          id?: string
          kind?: string
          metadata?: NonNullable<Json>
          scheduled_at?: string | null
          status?: string
          study_plan_id?: string
          title?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "assistant_study_items_study_plan_id_fkey"
            columns: ["study_plan_id"]
            isOneToOne: false
            referencedRelation: "assistant_study_plans"
            referencedColumns: ["id"]
          },
        ]
      }
      assistant_study_plans: {
        Row: {
          assistant_level: string
          created_at: string
          goal: string | null
          id: string
          metadata: NonNullable<Json>
          progress: NonNullable<Json>
          status: string
          subject: string | null
          title: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          assistant_level?: string
          created_at?: string
          goal?: string | null
          id?: string
          metadata?: NonNullable<Json>
          progress?: NonNullable<Json>
          status?: string
          subject?: string | null
          title: string
          updated_at?: string
          user_id: string
        }
        Update: {
          assistant_level?: string
          created_at?: string
          goal?: string | null
          id?: string
          metadata?: NonNullable<Json>
          progress?: NonNullable<Json>
          status?: string
          subject?: string | null
          title?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      assistant_turn_logs: {
        Row: {
          actions_count: number
          conversation_id: string | null
          created_at: string
          duration_ms: number | null
          error: string | null
          id: string
          intent: string | null
          mode: string | null
          researched: boolean
          sources: NonNullable<Json>
          user_id: string
        }
        ComputedFields: never
        Insert: {
          actions_count?: number
          conversation_id?: string | null
          created_at?: string
          duration_ms?: number | null
          error?: string | null
          id?: string
          intent?: string | null
          mode?: string | null
          researched?: boolean
          sources?: NonNullable<Json>
          user_id: string
        }
        Update: {
          actions_count?: number
          conversation_id?: string | null
          created_at?: string
          duration_ms?: number | null
          error?: string | null
          id?: string
          intent?: string | null
          mode?: string | null
          researched?: boolean
          sources?: NonNullable<Json>
          user_id?: string
        }
        Relationships: []
      }
      assistant_webhook_endpoints: {
        Row: {
          approved_config: NonNullable<Json>
          automation_id: string
          bindings: NonNullable<Json>
          created_at: string
          id: string
          revision: string
          secret_ciphertext: string
          status: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          approved_config?: NonNullable<Json>
          automation_id: string
          bindings?: NonNullable<Json>
          created_at?: string
          id?: string
          revision?: string
          secret_ciphertext: string
          status?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          approved_config?: NonNullable<Json>
          automation_id?: string
          bindings?: NonNullable<Json>
          created_at?: string
          id?: string
          revision?: string
          secret_ciphertext?: string
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "assistant_webhook_endpoints_automation_id_fkey"
            columns: ["automation_id"]
            isOneToOne: true
            referencedRelation: "assistant_automations"
            referencedColumns: ["id"]
          },
        ]
      }
      assistant_webhook_events: {
        Row: {
          body_hash: string
          completed_at: string | null
          endpoint_id: string
          event_key: string
          id: string
          payload_ciphertext: string | null
          received_at: string
          result_code: string | null
          revision: string
          started_at: string | null
          status: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          body_hash: string
          completed_at?: string | null
          endpoint_id: string
          event_key: string
          id?: string
          payload_ciphertext?: string | null
          received_at?: string
          result_code?: string | null
          revision: string
          started_at?: string | null
          status?: string
          user_id: string
        }
        Update: {
          body_hash?: string
          completed_at?: string | null
          endpoint_id?: string
          event_key?: string
          id?: string
          payload_ciphertext?: string | null
          received_at?: string
          result_code?: string | null
          revision?: string
          started_at?: string | null
          status?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "assistant_webhook_events_endpoint_id_fkey"
            columns: ["endpoint_id"]
            isOneToOne: false
            referencedRelation: "assistant_webhook_endpoints"
            referencedColumns: ["id"]
          },
        ]
      }
      audit_logs: {
        Row: {
          action: string
          after: Json | null
          before: Json | null
          created_at: string
          entity: string
          entity_id: string | null
          id: string
          ip: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          action: string
          after?: Json | null
          before?: Json | null
          created_at?: string
          entity: string
          entity_id?: string | null
          id?: string
          ip?: string | null
          user_id?: string | null
        }
        Update: {
          action?: string
          after?: Json | null
          before?: Json | null
          created_at?: string
          entity?: string
          entity_id?: string | null
          id?: string
          ip?: string | null
          user_id?: string | null
        }
        Relationships: []
      }
      bank_connections: {
        Row: {
          account_name: string
          api_key: string | null
          balance: number | null
          created_at: string
          id: string
          last_synced_at: string | null
          provider: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          account_name: string
          api_key?: string | null
          balance?: number | null
          created_at?: string
          id?: string
          last_synced_at?: string | null
          provider: string
          updated_at?: string
          user_id: string
        }
        Update: {
          account_name?: string
          api_key?: string | null
          balance?: number | null
          created_at?: string
          id?: string
          last_synced_at?: string | null
          provider?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      bf_appointments: {
        Row: {
          client_id: string | null
          created_at: string | null
          id: string
          paid: boolean
          price: number
          service_id: string | null
          starts_at: string
          status: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          client_id?: string | null
          created_at?: string | null
          id?: string
          paid?: boolean
          price?: number
          service_id?: string | null
          starts_at: string
          status?: string
          user_id?: string
        }
        Update: {
          client_id?: string | null
          created_at?: string | null
          id?: string
          paid?: boolean
          price?: number
          service_id?: string | null
          starts_at?: string
          status?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "bf_appointments_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "bf_clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bf_appointments_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "bf_services"
            referencedColumns: ["id"]
          },
        ]
      }
      bf_barbershops: {
        Row: {
          address: string | null
          close_time: string | null
          created_at: string | null
          name: string
          open_days: string | null
          open_time: string | null
          owner_name: string | null
          phone: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          address?: string | null
          close_time?: string | null
          created_at?: string | null
          name?: string
          open_days?: string | null
          open_time?: string | null
          owner_name?: string | null
          phone?: string | null
          user_id: string
        }
        Update: {
          address?: string | null
          close_time?: string | null
          created_at?: string | null
          name?: string
          open_days?: string | null
          open_time?: string | null
          owner_name?: string | null
          phone?: string | null
          user_id?: string
        }
        Relationships: []
      }
      bf_clients: {
        Row: {
          created_at: string | null
          email: string | null
          id: string
          name: string
          notes: string | null
          phone: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          email?: string | null
          id?: string
          name: string
          notes?: string | null
          phone?: string | null
          user_id?: string
        }
        Update: {
          created_at?: string | null
          email?: string | null
          id?: string
          name?: string
          notes?: string | null
          phone?: string | null
          user_id?: string
        }
        Relationships: []
      }
      bf_payments: {
        Row: {
          amount: number
          created_at: string | null
          id: string
          provider_ref: string | null
          status: string
          updated_at: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          created_at?: string | null
          id?: string
          provider_ref?: string | null
          status?: string
          updated_at?: string | null
          user_id: string
        }
        Update: {
          amount?: number
          created_at?: string | null
          id?: string
          provider_ref?: string | null
          status?: string
          updated_at?: string | null
          user_id?: string
        }
        Relationships: []
      }
      bf_services: {
        Row: {
          created_at: string | null
          description: string | null
          duration_min: number
          id: string
          name: string
          price: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          description?: string | null
          duration_min?: number
          id?: string
          name: string
          price?: number
          user_id?: string
        }
        Update: {
          created_at?: string | null
          description?: string | null
          duration_min?: number
          id?: string
          name?: string
          price?: number
          user_id?: string
        }
        Relationships: []
      }
      bf_subscriptions: {
        Row: {
          amount: number
          canceled_at: string | null
          next_billing: string | null
          plan: string
          started_at: string | null
          status: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          amount?: number
          canceled_at?: string | null
          next_billing?: string | null
          plan?: string
          started_at?: string | null
          status?: string
          user_id: string
        }
        Update: {
          amount?: number
          canceled_at?: string | null
          next_billing?: string | null
          plan?: string
          started_at?: string | null
          status?: string
          user_id?: string
        }
        Relationships: []
      }
      billing_events: {
        Row: {
          created_at: string
          event: string
          id: string
          metadata: NonNullable<Json>
          plan_after: string | null
          plan_before: string | null
          trial_status: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          event: string
          id?: string
          metadata?: NonNullable<Json>
          plan_after?: string | null
          plan_before?: string | null
          trial_status?: string | null
          user_id: string
        }
        Update: {
          created_at?: string
          event?: string
          id?: string
          metadata?: NonNullable<Json>
          plan_after?: string | null
          plan_before?: string | null
          trial_status?: string | null
          user_id?: string
        }
        Relationships: []
      }
      billing_webhook_events: {
        Row: {
          created_at: string
          error: string | null
          event_type: string | null
          id: string
          payload_safe: NonNullable<Json>
          processed: boolean
          processed_at: string | null
          provider: string
          provider_event_id: string
          subscription_id: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          error?: string | null
          event_type?: string | null
          id?: string
          payload_safe?: NonNullable<Json>
          processed?: boolean
          processed_at?: string | null
          provider: string
          provider_event_id: string
          subscription_id?: string | null
          user_id?: string | null
        }
        Update: {
          created_at?: string
          error?: string | null
          event_type?: string | null
          id?: string
          payload_safe?: NonNullable<Json>
          processed?: boolean
          processed_at?: string | null
          provider?: string
          provider_event_id?: string
          subscription_id?: string | null
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "billing_webhook_events_subscription_id_fkey"
            columns: ["subscription_id"]
            isOneToOne: false
            referencedRelation: "subscriptions"
            referencedColumns: ["id"]
          },
        ]
      }
      builder_pages: {
        Row: {
          created_at: string
          id: string
          meta: NonNullable<Json>
          order_index: number
          project_id: string
          slug: string
          status: string
          title: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          meta?: NonNullable<Json>
          order_index?: number
          project_id: string
          slug: string
          status?: string
          title?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          meta?: NonNullable<Json>
          order_index?: number
          project_id?: string
          slug?: string
          status?: string
          title?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "builder_pages_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "ai_builder_projects"
            referencedColumns: ["id"]
          },
        ]
      }
      calendar_feeds: {
        Row: {
          created_at: string
          id: string
          token: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          token?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          token?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      capabilities: {
        Row: {
          assistant_capability: string | null
          category: string
          complexity: string
          created_at: string
          description: string
          domain_id: string | null
          domain_slug: string
          id: string
          maximum_level: string
          minimum_level: string
          name: string
          objective: string
          preconditions: string
          requires_permission: boolean
          requires_tools: boolean
          slug: string
          status: string
          supports_automation: boolean
          supports_background: boolean
          supports_multistep: boolean
          updated_at: string
          version: number
          when_not_to_use: string
          when_to_use: string
        }
        ComputedFields: never
        Insert: {
          assistant_capability?: string | null
          category?: string
          complexity?: string
          created_at?: string
          description?: string
          domain_id?: string | null
          domain_slug?: string
          id?: string
          maximum_level?: string
          minimum_level?: string
          name: string
          objective?: string
          preconditions?: string
          requires_permission?: boolean
          requires_tools?: boolean
          slug: string
          status?: string
          supports_automation?: boolean
          supports_background?: boolean
          supports_multistep?: boolean
          updated_at?: string
          version?: number
          when_not_to_use?: string
          when_to_use?: string
        }
        Update: {
          assistant_capability?: string | null
          category?: string
          complexity?: string
          created_at?: string
          description?: string
          domain_id?: string | null
          domain_slug?: string
          id?: string
          maximum_level?: string
          minimum_level?: string
          name?: string
          objective?: string
          preconditions?: string
          requires_permission?: boolean
          requires_tools?: boolean
          slug?: string
          status?: string
          supports_automation?: boolean
          supports_background?: boolean
          supports_multistep?: boolean
          updated_at?: string
          version?: number
          when_not_to_use?: string
          when_to_use?: string
        }
        Relationships: [
          {
            foreignKeyName: "capabilities_domain_id_fkey"
            columns: ["domain_id"]
            isOneToOne: false
            referencedRelation: "knowledge_domains"
            referencedColumns: ["id"]
          },
        ]
      }
      capability_counterexamples: {
        Row: {
          action: string
          capability_id: string
          capability_slug: string
          classification: string
          id: string
          input: string
          reason: string
          wrong_output: string
        }
        ComputedFields: never
        Insert: {
          action?: string
          capability_id: string
          capability_slug: string
          classification?: string
          id?: string
          input: string
          reason?: string
          wrong_output: string
        }
        Update: {
          action?: string
          capability_id?: string
          capability_slug?: string
          classification?: string
          id?: string
          input?: string
          reason?: string
          wrong_output?: string
        }
        Relationships: [
          {
            foreignKeyName: "capability_counterexamples_capability_id_fkey"
            columns: ["capability_id"]
            isOneToOne: false
            referencedRelation: "capabilities"
            referencedColumns: ["id"]
          },
        ]
      }
      capability_dependencies: {
        Row: {
          capability_id: string
          capability_slug: string
          depends_on_slug: string
          id: string
          kind: string
        }
        ComputedFields: never
        Insert: {
          capability_id: string
          capability_slug: string
          depends_on_slug: string
          id?: string
          kind?: string
        }
        Update: {
          capability_id?: string
          capability_slug?: string
          depends_on_slug?: string
          id?: string
          kind?: string
        }
        Relationships: [
          {
            foreignKeyName: "capability_dependencies_capability_id_fkey"
            columns: ["capability_id"]
            isOneToOne: false
            referencedRelation: "capabilities"
            referencedColumns: ["id"]
          },
        ]
      }
      capability_errors: {
        Row: {
          alternative_strategy: string
          capability_id: string | null
          capability_slug: string
          code: string
          detection: string
          id: string
          max_retries: number
          retryable: boolean
          severity: string
          stop_condition: string
          title: string
          user_message: string
        }
        ComputedFields: never
        Insert: {
          alternative_strategy?: string
          capability_id?: string | null
          capability_slug?: string
          code: string
          detection?: string
          id?: string
          max_retries?: number
          retryable?: boolean
          severity?: string
          stop_condition?: string
          title: string
          user_message?: string
        }
        Update: {
          alternative_strategy?: string
          capability_id?: string | null
          capability_slug?: string
          code?: string
          detection?: string
          id?: string
          max_retries?: number
          retryable?: boolean
          severity?: string
          stop_condition?: string
          title?: string
          user_message?: string
        }
        Relationships: [
          {
            foreignKeyName: "capability_errors_capability_id_fkey"
            columns: ["capability_id"]
            isOneToOne: false
            referencedRelation: "capabilities"
            referencedColumns: ["id"]
          },
        ]
      }
      capability_examples: {
        Row: {
          capability_id: string
          capability_slug: string
          expected_output: string
          id: string
          input: string
          note: string
        }
        ComputedFields: never
        Insert: {
          capability_id: string
          capability_slug: string
          expected_output: string
          id?: string
          input: string
          note?: string
        }
        Update: {
          capability_id?: string
          capability_slug?: string
          expected_output?: string
          id?: string
          input?: string
          note?: string
        }
        Relationships: [
          {
            foreignKeyName: "capability_examples_capability_id_fkey"
            columns: ["capability_id"]
            isOneToOne: false
            referencedRelation: "capabilities"
            referencedColumns: ["id"]
          },
        ]
      }
      capability_executions: {
        Row: {
          capability_slug: string
          error: string
          finished_at: string | null
          id: string
          level: string
          plan: NonNullable<Json>
          request: string
          started_at: string
          status: string
          user_id: string
          validations: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          capability_slug: string
          error?: string
          finished_at?: string | null
          id?: string
          level?: string
          plan?: NonNullable<Json>
          request?: string
          started_at?: string
          status?: string
          user_id: string
          validations?: NonNullable<Json>
        }
        Update: {
          capability_slug?: string
          error?: string
          finished_at?: string | null
          id?: string
          level?: string
          plan?: NonNullable<Json>
          request?: string
          started_at?: string
          status?: string
          user_id?: string
          validations?: NonNullable<Json>
        }
        Relationships: []
      }
      capability_inputs: {
        Row: {
          capability_id: string
          capability_slug: string
          description: string
          example: string
          id: string
          kind: string
          label: string
          name: string
          required: boolean
        }
        ComputedFields: never
        Insert: {
          capability_id: string
          capability_slug: string
          description?: string
          example?: string
          id?: string
          kind?: string
          label?: string
          name: string
          required?: boolean
        }
        Update: {
          capability_id?: string
          capability_slug?: string
          description?: string
          example?: string
          id?: string
          kind?: string
          label?: string
          name?: string
          required?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "capability_inputs_capability_id_fkey"
            columns: ["capability_id"]
            isOneToOne: false
            referencedRelation: "capabilities"
            referencedColumns: ["id"]
          },
        ]
      }
      capability_level_access: {
        Row: {
          allowed: boolean
          capability_id: string
          capability_slug: string
          id: string
          level: string
          notes: string
        }
        ComputedFields: never
        Insert: {
          allowed?: boolean
          capability_id: string
          capability_slug: string
          id?: string
          level: string
          notes?: string
        }
        Update: {
          allowed?: boolean
          capability_id?: string
          capability_slug?: string
          id?: string
          level?: string
          notes?: string
        }
        Relationships: [
          {
            foreignKeyName: "capability_level_access_capability_id_fkey"
            columns: ["capability_id"]
            isOneToOne: false
            referencedRelation: "capabilities"
            referencedColumns: ["id"]
          },
        ]
      }
      capability_outputs: {
        Row: {
          capability_id: string
          capability_slug: string
          description: string
          id: string
          kind: string
          name: string
          validation: string
        }
        ComputedFields: never
        Insert: {
          capability_id: string
          capability_slug: string
          description?: string
          id?: string
          kind?: string
          name: string
          validation?: string
        }
        Update: {
          capability_id?: string
          capability_slug?: string
          description?: string
          id?: string
          kind?: string
          name?: string
          validation?: string
        }
        Relationships: [
          {
            foreignKeyName: "capability_outputs_capability_id_fkey"
            columns: ["capability_id"]
            isOneToOne: false
            referencedRelation: "capabilities"
            referencedColumns: ["id"]
          },
        ]
      }
      capability_recovery: {
        Row: {
          capability_id: string | null
          capability_slug: string
          error_code: string
          id: string
          steps: NonNullable<Json>
          strategy: string
        }
        ComputedFields: never
        Insert: {
          capability_id?: string | null
          capability_slug?: string
          error_code: string
          id?: string
          steps?: NonNullable<Json>
          strategy: string
        }
        Update: {
          capability_id?: string | null
          capability_slug?: string
          error_code?: string
          id?: string
          steps?: NonNullable<Json>
          strategy?: string
        }
        Relationships: [
          {
            foreignKeyName: "capability_recovery_capability_id_fkey"
            columns: ["capability_id"]
            isOneToOne: false
            referencedRelation: "capabilities"
            referencedColumns: ["id"]
          },
        ]
      }
      capability_router_events: {
        Row: {
          block_reason: string | null
          capability_id: string | null
          confidence: number | null
          created_at: string
          current_module: string
          decision: string
          error: string | null
          id: string
          intent: string | null
          recommended_module: string | null
          request_text: string
          result: string | null
          surface: string
          tool: string | null
          user_id: string | null
          user_level: string | null
          user_plan: string | null
        }
        ComputedFields: never
        Insert: {
          block_reason?: string | null
          capability_id?: string | null
          confidence?: number | null
          created_at?: string
          current_module: string
          decision: string
          error?: string | null
          id?: string
          intent?: string | null
          recommended_module?: string | null
          request_text: string
          result?: string | null
          surface: string
          tool?: string | null
          user_id?: string | null
          user_level?: string | null
          user_plan?: string | null
        }
        Update: {
          block_reason?: string | null
          capability_id?: string | null
          confidence?: number | null
          created_at?: string
          current_module?: string
          decision?: string
          error?: string | null
          id?: string
          intent?: string | null
          recommended_module?: string | null
          request_text?: string
          result?: string | null
          surface?: string
          tool?: string | null
          user_id?: string | null
          user_level?: string | null
          user_plan?: string | null
        }
        Relationships: []
      }
      capability_rules: {
        Row: {
          capability_id: string
          capability_slug: string
          id: string
          rule_type: string
          severity: string
          statement: string
        }
        ComputedFields: never
        Insert: {
          capability_id: string
          capability_slug: string
          id?: string
          rule_type?: string
          severity?: string
          statement: string
        }
        Update: {
          capability_id?: string
          capability_slug?: string
          id?: string
          rule_type?: string
          severity?: string
          statement?: string
        }
        Relationships: [
          {
            foreignKeyName: "capability_rules_capability_id_fkey"
            columns: ["capability_id"]
            isOneToOne: false
            referencedRelation: "capabilities"
            referencedColumns: ["id"]
          },
        ]
      }
      capability_steps: {
        Row: {
          capability_id: string
          capability_slug: string
          condition: string
          created_at: string
          error_code: string
          expected_output: string
          id: string
          input_required: string
          instruction: string
          name: string
          next_step: string
          objective: string
          position: number
          recovery: string
          tool_slug: string | null
          validation: string
        }
        ComputedFields: never
        Insert: {
          capability_id: string
          capability_slug: string
          condition?: string
          created_at?: string
          error_code?: string
          expected_output?: string
          id?: string
          input_required?: string
          instruction?: string
          name: string
          next_step?: string
          objective?: string
          position: number
          recovery?: string
          tool_slug?: string | null
          validation?: string
        }
        Update: {
          capability_id?: string
          capability_slug?: string
          condition?: string
          created_at?: string
          error_code?: string
          expected_output?: string
          id?: string
          input_required?: string
          instruction?: string
          name?: string
          next_step?: string
          objective?: string
          position?: number
          recovery?: string
          tool_slug?: string | null
          validation?: string
        }
        Relationships: [
          {
            foreignKeyName: "capability_steps_capability_id_fkey"
            columns: ["capability_id"]
            isOneToOne: false
            referencedRelation: "capabilities"
            referencedColumns: ["id"]
          },
        ]
      }
      capability_test_cases: {
        Row: {
          capability_id: string
          capability_slug: string
          expectation: string
          id: string
          input: string
          kind: string
          name: string
          scenario: string
        }
        ComputedFields: never
        Insert: {
          capability_id: string
          capability_slug: string
          expectation?: string
          id?: string
          input?: string
          kind?: string
          name: string
          scenario?: string
        }
        Update: {
          capability_id?: string
          capability_slug?: string
          expectation?: string
          id?: string
          input?: string
          kind?: string
          name?: string
          scenario?: string
        }
        Relationships: [
          {
            foreignKeyName: "capability_test_cases_capability_id_fkey"
            columns: ["capability_id"]
            isOneToOne: false
            referencedRelation: "capabilities"
            referencedColumns: ["id"]
          },
        ]
      }
      capability_tools: {
        Row: {
          capability_id: string
          capability_slug: string
          id: string
          purpose: string
          required: boolean
          tool_slug: string
        }
        ComputedFields: never
        Insert: {
          capability_id: string
          capability_slug: string
          id?: string
          purpose?: string
          required?: boolean
          tool_slug: string
        }
        Update: {
          capability_id?: string
          capability_slug?: string
          id?: string
          purpose?: string
          required?: boolean
          tool_slug?: string
        }
        Relationships: [
          {
            foreignKeyName: "capability_tools_capability_id_fkey"
            columns: ["capability_id"]
            isOneToOne: false
            referencedRelation: "capabilities"
            referencedColumns: ["id"]
          },
        ]
      }
      capability_validations: {
        Row: {
          blocking: boolean
          capability_id: string
          capability_slug: string
          code: string
          id: string
          method: string
          question: string
        }
        ComputedFields: never
        Insert: {
          blocking?: boolean
          capability_id: string
          capability_slug: string
          code: string
          id?: string
          method?: string
          question: string
        }
        Update: {
          blocking?: boolean
          capability_id?: string
          capability_slug?: string
          code?: string
          id?: string
          method?: string
          question?: string
        }
        Relationships: [
          {
            foreignKeyName: "capability_validations_capability_id_fkey"
            columns: ["capability_id"]
            isOneToOne: false
            referencedRelation: "capabilities"
            referencedColumns: ["id"]
          },
        ]
      }
      capability_versions: {
        Row: {
          capability_id: string
          capability_slug: string
          change_reason: string
          created_at: string
          id: string
          snapshot: NonNullable<Json>
          status: string
          version: number
        }
        ComputedFields: never
        Insert: {
          capability_id: string
          capability_slug: string
          change_reason?: string
          created_at?: string
          id?: string
          snapshot?: NonNullable<Json>
          status?: string
          version: number
        }
        Update: {
          capability_id?: string
          capability_slug?: string
          change_reason?: string
          created_at?: string
          id?: string
          snapshot?: NonNullable<Json>
          status?: string
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "capability_versions_capability_id_fkey"
            columns: ["capability_id"]
            isOneToOne: false
            referencedRelation: "capabilities"
            referencedColumns: ["id"]
          },
        ]
      }
      commission_ledger: {
        Row: {
          affiliate_id: string
          amount_cents: number
          conversion_id: string | null
          created_at: string
          description: string | null
          id: string
          period: string
          reference_id: string | null
          type: string
        }
        ComputedFields: never
        Insert: {
          affiliate_id: string
          amount_cents: number
          conversion_id?: string | null
          created_at?: string
          description?: string | null
          id?: string
          period?: string
          reference_id?: string | null
          type: string
        }
        Update: {
          affiliate_id?: string
          amount_cents?: number
          conversion_id?: string | null
          created_at?: string
          description?: string | null
          id?: string
          period?: string
          reference_id?: string | null
          type?: string
        }
        Relationships: [
          {
            foreignKeyName: "commission_ledger_affiliate_id_fkey"
            columns: ["affiliate_id"]
            isOneToOne: false
            referencedRelation: "affiliate_admins"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "commission_ledger_conversion_id_fkey"
            columns: ["conversion_id"]
            isOneToOne: false
            referencedRelation: "affiliate_conversions"
            referencedColumns: ["id"]
          },
        ]
      }
      complementary_videos: {
        Row: {
          created_at: string
          description: string | null
          duration: string | null
          has_subtitles_pt: boolean
          id: string
          language: string
          module_id: string
          position: number
          title: string
          topic: string | null
          url: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description?: string | null
          duration?: string | null
          has_subtitles_pt?: boolean
          id?: string
          language?: string
          module_id: string
          position?: number
          title: string
          topic?: string | null
          url: string
        }
        Update: {
          created_at?: string
          description?: string | null
          duration?: string | null
          has_subtitles_pt?: boolean
          id?: string
          language?: string
          module_id?: string
          position?: number
          title?: string
          topic?: string | null
          url?: string
        }
        Relationships: [
          {
            foreignKeyName: "complementary_videos_module_id_fkey"
            columns: ["module_id"]
            isOneToOne: false
            referencedRelation: "modules"
            referencedColumns: ["id"]
          },
        ]
      }
      connector_logs: {
        Row: {
          action: string
          created_at: string
          id: string
          latency_ms: number | null
          message: string | null
          project_id: string | null
          provider: string
          status: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          action: string
          created_at?: string
          id?: string
          latency_ms?: number | null
          message?: string | null
          project_id?: string | null
          provider: string
          status: string
          user_id: string
        }
        Update: {
          action?: string
          created_at?: string
          id?: string
          latency_ms?: number | null
          message?: string | null
          project_id?: string | null
          provider?: string
          status?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "connector_logs_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "ai_builder_projects"
            referencedColumns: ["id"]
          },
        ]
      }
      conversion_proofs: {
        Row: {
          affiliate_id: string
          ai_analysis: NonNullable<Json>
          confidence_score: number
          conversion_id: string
          created_at: string
          duplicate_check: NonNullable<Json>
          file_hash_sha256: string
          id: string
          ocr_data: NonNullable<Json>
          storage_path: string
          transaction_match: boolean
        }
        ComputedFields: never
        Insert: {
          affiliate_id: string
          ai_analysis?: NonNullable<Json>
          confidence_score?: number
          conversion_id: string
          created_at?: string
          duplicate_check?: NonNullable<Json>
          file_hash_sha256: string
          id?: string
          ocr_data?: NonNullable<Json>
          storage_path: string
          transaction_match?: boolean
        }
        Update: {
          affiliate_id?: string
          ai_analysis?: NonNullable<Json>
          confidence_score?: number
          conversion_id?: string
          created_at?: string
          duplicate_check?: NonNullable<Json>
          file_hash_sha256?: string
          id?: string
          ocr_data?: NonNullable<Json>
          storage_path?: string
          transaction_match?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "conversion_proofs_affiliate_id_fkey"
            columns: ["affiliate_id"]
            isOneToOne: false
            referencedRelation: "affiliate_admins"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "conversion_proofs_conversion_id_fkey"
            columns: ["conversion_id"]
            isOneToOne: false
            referencedRelation: "affiliate_conversions"
            referencedColumns: ["id"]
          },
        ]
      }
      creative_memory: {
        Row: {
          created_at: string
          fingerprint: NonNullable<Json>
          id: string
          identity: NonNullable<Json>
          niche: string | null
          project_id: string | null
          signature: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          fingerprint?: NonNullable<Json>
          id?: string
          identity?: NonNullable<Json>
          niche?: string | null
          project_id?: string | null
          signature: string
        }
        Update: {
          created_at?: string
          fingerprint?: NonNullable<Json>
          id?: string
          identity?: NonNullable<Json>
          niche?: string | null
          project_id?: string | null
          signature?: string
        }
        Relationships: []
      }
      credit_grants: {
        Row: {
          amount: number
          created_at: string
          cycle_key: string | null
          expires_at: string | null
          external_ref: string | null
          id: string
          metadata: NonNullable<Json>
          reason: string | null
          remaining: number
          source: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          created_at?: string
          cycle_key?: string | null
          expires_at?: string | null
          external_ref?: string | null
          id?: string
          metadata?: NonNullable<Json>
          reason?: string | null
          remaining: number
          source: string
          updated_at?: string
          user_id: string
        }
        Update: {
          amount?: number
          created_at?: string
          cycle_key?: string | null
          expires_at?: string | null
          external_ref?: string | null
          id?: string
          metadata?: NonNullable<Json>
          reason?: string | null
          remaining?: number
          source?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      credit_operation_types: {
        Row: {
          active: boolean
          category: string
          code: string
          config: NonNullable<Json>
          cost: number
          created_at: string
          description: string | null
          max_cost: number | null
          min_cost: number | null
          name: string
          updated_at: string
          version: number
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          category?: string
          code: string
          config?: NonNullable<Json>
          cost: number
          created_at?: string
          description?: string | null
          max_cost?: number | null
          min_cost?: number | null
          name: string
          updated_at?: string
          version?: number
        }
        Update: {
          active?: boolean
          category?: string
          code?: string
          config?: NonNullable<Json>
          cost?: number
          created_at?: string
          description?: string | null
          max_cost?: number | null
          min_cost?: number | null
          name?: string
          updated_at?: string
          version?: number
        }
        Relationships: []
      }
      credit_operations: {
        Row: {
          ai_reference: string | null
          allocation: NonNullable<Json>
          consumed_amount: number
          correlation_id: string | null
          cost: number
          created_at: string
          error: string | null
          expires_at: string | null
          id: string
          idempotency_key: string
          metadata: NonNullable<Json>
          operation_code: string
          project_id: string | null
          released_amount: number
          reserved_at: string | null
          settled_at: string | null
          state: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          ai_reference?: string | null
          allocation?: NonNullable<Json>
          consumed_amount?: number
          correlation_id?: string | null
          cost: number
          created_at?: string
          error?: string | null
          expires_at?: string | null
          id?: string
          idempotency_key: string
          metadata?: NonNullable<Json>
          operation_code: string
          project_id?: string | null
          released_amount?: number
          reserved_at?: string | null
          settled_at?: string | null
          state?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          ai_reference?: string | null
          allocation?: NonNullable<Json>
          consumed_amount?: number
          correlation_id?: string | null
          cost?: number
          created_at?: string
          error?: string | null
          expires_at?: string | null
          id?: string
          idempotency_key?: string
          metadata?: NonNullable<Json>
          operation_code?: string
          project_id?: string | null
          released_amount?: number
          reserved_at?: string | null
          settled_at?: string | null
          state?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      crm_activities: {
        Row: {
          client_id: string | null
          created_at: string
          description: string | null
          id: string
          project_id: string | null
          title: string
          type: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          client_id?: string | null
          created_at?: string
          description?: string | null
          id?: string
          project_id?: string | null
          title: string
          type: string
          user_id: string
        }
        Update: {
          client_id?: string | null
          created_at?: string
          description?: string | null
          id?: string
          project_id?: string | null
          title?: string
          type?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "crm_activities_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "crm_clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "crm_activities_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "crm_projects"
            referencedColumns: ["id"]
          },
        ]
      }
      crm_clients: {
        Row: {
          avatar_url: string | null
          city: string | null
          company: string | null
          created_at: string
          email: string | null
          full_name: string
          id: string
          last_activity_at: string
          notes: string | null
          phone: string | null
          status: Database["public"]["Enums"]["crm_client_status"]
          updated_at: string
          user_id: string
          whatsapp: string | null
        }
        ComputedFields: never
        Insert: {
          avatar_url?: string | null
          city?: string | null
          company?: string | null
          created_at?: string
          email?: string | null
          full_name: string
          id?: string
          last_activity_at?: string
          notes?: string | null
          phone?: string | null
          status?: Database["public"]["Enums"]["crm_client_status"]
          updated_at?: string
          user_id: string
          whatsapp?: string | null
        }
        Update: {
          avatar_url?: string | null
          city?: string | null
          company?: string | null
          created_at?: string
          email?: string | null
          full_name?: string
          id?: string
          last_activity_at?: string
          notes?: string | null
          phone?: string | null
          status?: Database["public"]["Enums"]["crm_client_status"]
          updated_at?: string
          user_id?: string
          whatsapp?: string | null
        }
        Relationships: []
      }
      crm_payments: {
        Row: {
          amount_paid: number
          amount_total: number
          client_id: string
          created_at: string
          id: string
          notes: string | null
          payment_date: string | null
          payment_method: string | null
          project_id: string | null
          status: Database["public"]["Enums"]["crm_payment_status"]
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          amount_paid?: number
          amount_total?: number
          client_id: string
          created_at?: string
          id?: string
          notes?: string | null
          payment_date?: string | null
          payment_method?: string | null
          project_id?: string | null
          status?: Database["public"]["Enums"]["crm_payment_status"]
          updated_at?: string
          user_id: string
        }
        Update: {
          amount_paid?: number
          amount_total?: number
          client_id?: string
          created_at?: string
          id?: string
          notes?: string | null
          payment_date?: string | null
          payment_method?: string | null
          project_id?: string | null
          status?: Database["public"]["Enums"]["crm_payment_status"]
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "crm_payments_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "crm_clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "crm_payments_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "crm_projects"
            referencedColumns: ["id"]
          },
        ]
      }
      crm_projects: {
        Row: {
          amount: number
          appointment_id: string | null
          client_id: string
          created_at: string
          description: string | null
          due_date: string | null
          id: string
          name: string
          progress: number
          start_date: string | null
          status: Database["public"]["Enums"]["crm_project_status"]
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          amount?: number
          appointment_id?: string | null
          client_id: string
          created_at?: string
          description?: string | null
          due_date?: string | null
          id?: string
          name: string
          progress?: number
          start_date?: string | null
          status?: Database["public"]["Enums"]["crm_project_status"]
          updated_at?: string
          user_id: string
        }
        Update: {
          amount?: number
          appointment_id?: string | null
          client_id?: string
          created_at?: string
          description?: string | null
          due_date?: string | null
          id?: string
          name?: string
          progress?: number
          start_date?: string | null
          status?: Database["public"]["Enums"]["crm_project_status"]
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "crm_projects_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "crm_clients"
            referencedColumns: ["id"]
          },
        ]
      }
      custom_domains: {
        Row: {
          auto_renew: boolean
          created_at: string
          dns_mode: string
          domain: string
          expires_at: string | null
          health: NonNullable<Json>
          id: string
          is_primary: boolean
          kind: string
          last_checked_at: string | null
          nameservers: NonNullable<Json>
          project_id: string | null
          provider: string
          redirect_to: string | null
          registered_at: string | null
          registrant: NonNullable<Json>
          ssl_status: string
          status: string
          transfer_status: string | null
          updated_at: string
          user_id: string
          verification_token: string
          verified_at: string | null
        }
        ComputedFields: never
        Insert: {
          auto_renew?: boolean
          created_at?: string
          dns_mode?: string
          domain: string
          expires_at?: string | null
          health?: NonNullable<Json>
          id?: string
          is_primary?: boolean
          kind?: string
          last_checked_at?: string | null
          nameservers?: NonNullable<Json>
          project_id?: string | null
          provider?: string
          redirect_to?: string | null
          registered_at?: string | null
          registrant?: NonNullable<Json>
          ssl_status?: string
          status?: string
          transfer_status?: string | null
          updated_at?: string
          user_id: string
          verification_token?: string
          verified_at?: string | null
        }
        Update: {
          auto_renew?: boolean
          created_at?: string
          dns_mode?: string
          domain?: string
          expires_at?: string | null
          health?: NonNullable<Json>
          id?: string
          is_primary?: boolean
          kind?: string
          last_checked_at?: string | null
          nameservers?: NonNullable<Json>
          project_id?: string | null
          provider?: string
          redirect_to?: string | null
          registered_at?: string | null
          registrant?: NonNullable<Json>
          ssl_status?: string
          status?: string
          transfer_status?: string | null
          updated_at?: string
          user_id?: string
          verification_token?: string
          verified_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "custom_domains_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "ai_builder_projects"
            referencedColumns: ["id"]
          },
        ]
      }
      decision_rules: {
        Row: {
          capability_slug: string
          id: string
          intent: string
          notes: string
          pattern: string
          priority: number
          requires_context: boolean
        }
        ComputedFields: never
        Insert: {
          capability_slug: string
          id?: string
          intent: string
          notes?: string
          pattern: string
          priority?: number
          requires_context?: boolean
        }
        Update: {
          capability_slug?: string
          id?: string
          intent?: string
          notes?: string
          pattern?: string
          priority?: number
          requires_context?: boolean
        }
        Relationships: []
      }
      design_references: {
        Row: {
          animation_rules: Json | null
          category: string | null
          color_palette: Json | null
          component_tokens: Json | null
          created_at: string
          description: string | null
          id: string
          image_url: string
          is_active: boolean
          layout_tokens: Json | null
          name: string
          preferred_categories: string[] | null
          priority: number
          quality_score: number
          spacing_rules: Json | null
          storage_path: string | null
          style_tokens: Json | null
          tags: string[] | null
          typography: Json | null
          updated_at: string
          version: number
          weight: number
        }
        ComputedFields: never
        Insert: {
          animation_rules?: Json | null
          category?: string | null
          color_palette?: Json | null
          component_tokens?: Json | null
          created_at?: string
          description?: string | null
          id?: string
          image_url: string
          is_active?: boolean
          layout_tokens?: Json | null
          name: string
          preferred_categories?: string[] | null
          priority?: number
          quality_score?: number
          spacing_rules?: Json | null
          storage_path?: string | null
          style_tokens?: Json | null
          tags?: string[] | null
          typography?: Json | null
          updated_at?: string
          version?: number
          weight?: number
        }
        Update: {
          animation_rules?: Json | null
          category?: string | null
          color_palette?: Json | null
          component_tokens?: Json | null
          created_at?: string
          description?: string | null
          id?: string
          image_url?: string
          is_active?: boolean
          layout_tokens?: Json | null
          name?: string
          preferred_categories?: string[] | null
          priority?: number
          quality_score?: number
          spacing_rules?: Json | null
          storage_path?: string | null
          style_tokens?: Json | null
          tags?: string[] | null
          typography?: Json | null
          updated_at?: string
          version?: number
          weight?: number
        }
        Relationships: []
      }
      domain_dns_records: {
        Row: {
          created_at: string
          domain_id: string
          id: string
          managed: boolean
          name: string
          priority: number | null
          ttl: number
          type: string
          updated_at: string
          user_id: string
          value: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          domain_id: string
          id?: string
          managed?: boolean
          name?: string
          priority?: number | null
          ttl?: number
          type: string
          updated_at?: string
          user_id: string
          value: string
        }
        Update: {
          created_at?: string
          domain_id?: string
          id?: string
          managed?: boolean
          name?: string
          priority?: number | null
          ttl?: number
          type?: string
          updated_at?: string
          user_id?: string
          value?: string
        }
        Relationships: [
          {
            foreignKeyName: "domain_dns_records_domain_id_fkey"
            columns: ["domain_id"]
            isOneToOne: false
            referencedRelation: "custom_domains"
            referencedColumns: ["id"]
          },
        ]
      }
      domain_orders: {
        Row: {
          amount_cents: number
          created_at: string
          currency: string
          discount_cents: number
          domain: string
          domain_id: string | null
          error_code: string | null
          id: string
          idempotency_key: string
          kind: string
          paid_at: string | null
          payment_id: string | null
          payment_method: string | null
          payment_status: string
          plan: string | null
          premium: boolean
          pricing: NonNullable<Json>
          project_id: string | null
          promotion_id: string | null
          provider: string
          provider_cost_cents: number | null
          provider_reference: string | null
          registrant: NonNullable<Json>
          renewal_price_cents: number | null
          status: string
          subsidy_cents: number
          tld: string
          updated_at: string
          user_id: string
          years: number
        }
        ComputedFields: never
        Insert: {
          amount_cents?: number
          created_at?: string
          currency?: string
          discount_cents?: number
          domain: string
          domain_id?: string | null
          error_code?: string | null
          id?: string
          idempotency_key: string
          kind?: string
          paid_at?: string | null
          payment_id?: string | null
          payment_method?: string | null
          payment_status?: string
          plan?: string | null
          premium?: boolean
          pricing?: NonNullable<Json>
          project_id?: string | null
          promotion_id?: string | null
          provider?: string
          provider_cost_cents?: number | null
          provider_reference?: string | null
          registrant?: NonNullable<Json>
          renewal_price_cents?: number | null
          status?: string
          subsidy_cents?: number
          tld: string
          updated_at?: string
          user_id: string
          years?: number
        }
        Update: {
          amount_cents?: number
          created_at?: string
          currency?: string
          discount_cents?: number
          domain?: string
          domain_id?: string | null
          error_code?: string | null
          id?: string
          idempotency_key?: string
          kind?: string
          paid_at?: string | null
          payment_id?: string | null
          payment_method?: string | null
          payment_status?: string
          plan?: string | null
          premium?: boolean
          pricing?: NonNullable<Json>
          project_id?: string | null
          promotion_id?: string | null
          provider?: string
          provider_cost_cents?: number | null
          provider_reference?: string | null
          registrant?: NonNullable<Json>
          renewal_price_cents?: number | null
          status?: string
          subsidy_cents?: number
          tld?: string
          updated_at?: string
          user_id?: string
          years?: number
        }
        Relationships: [
          {
            foreignKeyName: "domain_orders_domain_id_fkey"
            columns: ["domain_id"]
            isOneToOne: false
            referencedRelation: "custom_domains"
            referencedColumns: ["id"]
          },
        ]
      }
      domain_price_audit: {
        Row: {
          changed_by: string | null
          created_at: string
          currency: string
          field: string
          id: string
          new_value: number | null
          previous_value: number | null
          reason: string | null
          tld: string | null
          tld_id: string | null
        }
        ComputedFields: never
        Insert: {
          changed_by?: string | null
          created_at?: string
          currency?: string
          field: string
          id?: string
          new_value?: number | null
          previous_value?: number | null
          reason?: string | null
          tld?: string | null
          tld_id?: string | null
        }
        Update: {
          changed_by?: string | null
          created_at?: string
          currency?: string
          field?: string
          id?: string
          new_value?: number | null
          previous_value?: number | null
          reason?: string | null
          tld?: string | null
          tld_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "domain_price_audit_tld_id_fkey"
            columns: ["tld_id"]
            isOneToOne: false
            referencedRelation: "domain_tlds"
            referencedColumns: ["id"]
          },
        ]
      }
      domain_prices: {
        Row: {
          active: boolean
          created_at: string
          currency: string
          enterprise_registration_price: number | null
          enterprise_renewal_price: number | null
          id: string
          max_subsidy: number
          minimum_margin: number
          nexora_registration_price: number | null
          nexora_renewal_price: number | null
          pro_registration_price: number | null
          pro_renewal_price: number | null
          promotion_active: boolean
          promotion_ends_at: string | null
          promotion_starts_at: string | null
          promotional_price: number | null
          provider: string
          provider_registration_cost: number | null
          provider_renewal_cost: number | null
          subsidized: boolean
          tld_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          created_at?: string
          currency?: string
          enterprise_registration_price?: number | null
          enterprise_renewal_price?: number | null
          id?: string
          max_subsidy?: number
          minimum_margin?: number
          nexora_registration_price?: number | null
          nexora_renewal_price?: number | null
          pro_registration_price?: number | null
          pro_renewal_price?: number | null
          promotion_active?: boolean
          promotion_ends_at?: string | null
          promotion_starts_at?: string | null
          promotional_price?: number | null
          provider?: string
          provider_registration_cost?: number | null
          provider_renewal_cost?: number | null
          subsidized?: boolean
          tld_id: string
          updated_at?: string
        }
        Update: {
          active?: boolean
          created_at?: string
          currency?: string
          enterprise_registration_price?: number | null
          enterprise_renewal_price?: number | null
          id?: string
          max_subsidy?: number
          minimum_margin?: number
          nexora_registration_price?: number | null
          nexora_renewal_price?: number | null
          pro_registration_price?: number | null
          pro_renewal_price?: number | null
          promotion_active?: boolean
          promotion_ends_at?: string | null
          promotion_starts_at?: string | null
          promotional_price?: number | null
          provider?: string
          provider_registration_cost?: number | null
          provider_renewal_cost?: number | null
          subsidized?: boolean
          tld_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "domain_prices_tld_id_fkey"
            columns: ["tld_id"]
            isOneToOne: false
            referencedRelation: "domain_tlds"
            referencedColumns: ["id"]
          },
        ]
      }
      domain_pricing_alerts: {
        Row: {
          created_at: string
          detail: NonNullable<Json>
          id: string
          kind: string
          message: string
          resolved: boolean
          severity: string
          tld: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          detail?: NonNullable<Json>
          id?: string
          kind: string
          message: string
          resolved?: boolean
          severity?: string
          tld?: string | null
        }
        Update: {
          created_at?: string
          detail?: NonNullable<Json>
          id?: string
          kind?: string
          message?: string
          resolved?: boolean
          severity?: string
          tld?: string | null
        }
        Relationships: []
      }
      domain_promotions: {
        Row: {
          active: boolean
          created_at: string
          currency: string
          discount_type: string
          discount_value: number
          ends_at: string | null
          first_year_only: boolean
          fixed_price: number | null
          id: string
          max_domains_per_user: number | null
          name: string
          plan: string | null
          renewal_price: number | null
          starts_at: string | null
          tld_id: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          created_at?: string
          currency?: string
          discount_type?: string
          discount_value?: number
          ends_at?: string | null
          first_year_only?: boolean
          fixed_price?: number | null
          id?: string
          max_domains_per_user?: number | null
          name: string
          plan?: string | null
          renewal_price?: number | null
          starts_at?: string | null
          tld_id?: string | null
          updated_at?: string
        }
        Update: {
          active?: boolean
          created_at?: string
          currency?: string
          discount_type?: string
          discount_value?: number
          ends_at?: string | null
          first_year_only?: boolean
          fixed_price?: number | null
          id?: string
          max_domains_per_user?: number | null
          name?: string
          plan?: string | null
          renewal_price?: number | null
          starts_at?: string | null
          tld_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "domain_promotions_tld_id_fkey"
            columns: ["tld_id"]
            isOneToOne: false
            referencedRelation: "domain_tlds"
            referencedColumns: ["id"]
          },
        ]
      }
      domain_tlds: {
        Row: {
          available: boolean
          category: string
          country_code: string | null
          created_at: string
          featured_tld: boolean
          id: string
          maximum_registration_years: number
          minimum_registration_years: number
          normalized_tld: string
          note: string | null
          priority: string
          provider: string
          registry: string | null
          requires_document: boolean
          requires_local_presence: boolean
          supports_dns: boolean
          supports_dnssec: boolean
          supports_privacy: boolean
          supports_registration: boolean
          supports_renewal: boolean
          supports_transfer: boolean
          tld: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          available?: boolean
          category?: string
          country_code?: string | null
          created_at?: string
          featured_tld?: boolean
          id?: string
          maximum_registration_years?: number
          minimum_registration_years?: number
          normalized_tld: string
          note?: string | null
          priority?: string
          provider?: string
          registry?: string | null
          requires_document?: boolean
          requires_local_presence?: boolean
          supports_dns?: boolean
          supports_dnssec?: boolean
          supports_privacy?: boolean
          supports_registration?: boolean
          supports_renewal?: boolean
          supports_transfer?: boolean
          tld: string
          updated_at?: string
        }
        Update: {
          available?: boolean
          category?: string
          country_code?: string | null
          created_at?: string
          featured_tld?: boolean
          id?: string
          maximum_registration_years?: number
          minimum_registration_years?: number
          normalized_tld?: string
          note?: string | null
          priority?: string
          provider?: string
          registry?: string | null
          requires_document?: boolean
          requires_local_presence?: boolean
          supports_dns?: boolean
          supports_dnssec?: boolean
          supports_privacy?: boolean
          supports_registration?: boolean
          supports_renewal?: boolean
          supports_transfer?: boolean
          tld?: string
          updated_at?: string
        }
        Relationships: []
      }
      editor_pending_edits: {
        Row: {
          created_at: string
          id: string
          plan: NonNullable<Json>
          project_id: string
          prompt: string | null
          status: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          plan: NonNullable<Json>
          project_id: string
          prompt?: string | null
          status?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          plan?: NonNullable<Json>
          project_id?: string
          prompt?: string | null
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      editor_snapshots: {
        Row: {
          created_at: string
          id: string
          project_id: string
          scope: string
          spec_after: NonNullable<Json>
          spec_before: NonNullable<Json>
          summary: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          project_id: string
          scope?: string
          spec_after: NonNullable<Json>
          spec_before: NonNullable<Json>
          summary?: string | null
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          project_id?: string
          scope?: string
          spec_after?: NonNullable<Json>
          spec_before?: NonNullable<Json>
          summary?: string | null
          user_id?: string
        }
        Relationships: []
      }
      edu_answers: {
        Row: {
          answer: string | null
          answered_at: string
          attempt_id: string
          confidence: number | null
          context: NonNullable<Json>
          criteria_scores: NonNullable<Json>
          error_evidence: NonNullable<Json>
          error_type: string | null
          feedback: string | null
          graded_at: string | null
          id: string
          is_correct: boolean | null
          needs_review: boolean
          perceived_difficulty: number | null
          points: number | null
          question_id: string
          score4: number | null
          time_ms: number | null
          tries: number
          user_id: string
          verdict: string | null
        }
        ComputedFields: never
        Insert: {
          answer?: string | null
          answered_at?: string
          attempt_id: string
          confidence?: number | null
          context?: NonNullable<Json>
          criteria_scores?: NonNullable<Json>
          error_evidence?: NonNullable<Json>
          error_type?: string | null
          feedback?: string | null
          graded_at?: string | null
          id?: string
          is_correct?: boolean | null
          needs_review?: boolean
          perceived_difficulty?: number | null
          points?: number | null
          question_id: string
          score4?: number | null
          time_ms?: number | null
          tries?: number
          user_id: string
          verdict?: string | null
        }
        Update: {
          answer?: string | null
          answered_at?: string
          attempt_id?: string
          confidence?: number | null
          context?: NonNullable<Json>
          criteria_scores?: NonNullable<Json>
          error_evidence?: NonNullable<Json>
          error_type?: string | null
          feedback?: string | null
          graded_at?: string | null
          id?: string
          is_correct?: boolean | null
          needs_review?: boolean
          perceived_difficulty?: number | null
          points?: number | null
          question_id?: string
          score4?: number | null
          time_ms?: number | null
          tries?: number
          user_id?: string
          verdict?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "edu_answers_attempt_id_fkey"
            columns: ["attempt_id"]
            isOneToOne: false
            referencedRelation: "edu_attempts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "edu_answers_question_id_fkey"
            columns: ["question_id"]
            isOneToOne: false
            referencedRelation: "edu_questions"
            referencedColumns: ["id"]
          },
        ]
      }
      edu_assessments: {
        Row: {
          blueprint: NonNullable<Json>
          created_at: string
          id: string
          journey_id: string
          kind: string
          node_id: string | null
          question_ids: string[]
          simulation_slot: number | null
          status: string
          title: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          blueprint?: NonNullable<Json>
          created_at?: string
          id?: string
          journey_id: string
          kind?: string
          node_id?: string | null
          question_ids?: string[]
          simulation_slot?: number | null
          status?: string
          title: string
          user_id: string
        }
        Update: {
          blueprint?: NonNullable<Json>
          created_at?: string
          id?: string
          journey_id?: string
          kind?: string
          node_id?: string | null
          question_ids?: string[]
          simulation_slot?: number | null
          status?: string
          title?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "edu_assessments_journey_id_fkey"
            columns: ["journey_id"]
            isOneToOne: false
            referencedRelation: "edu_journeys"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "edu_assessments_node_id_fkey"
            columns: ["node_id"]
            isOneToOne: false
            referencedRelation: "edu_curriculum_nodes"
            referencedColumns: ["id"]
          },
        ]
      }
      edu_attempts: {
        Row: {
          assessment_id: string
          evaluated_at: string | null
          id: string
          locked_at: string | null
          max_score: number | null
          number: number
          percent: number | null
          result: NonNullable<Json>
          score: number | null
          started_at: string
          status: string
          submitted_at: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          assessment_id: string
          evaluated_at?: string | null
          id?: string
          locked_at?: string | null
          max_score?: number | null
          number: number
          percent?: number | null
          result?: NonNullable<Json>
          score?: number | null
          started_at?: string
          status?: string
          submitted_at?: string | null
          user_id: string
        }
        Update: {
          assessment_id?: string
          evaluated_at?: string | null
          id?: string
          locked_at?: string | null
          max_score?: number | null
          number?: number
          percent?: number | null
          result?: NonNullable<Json>
          score?: number | null
          started_at?: string
          status?: string
          submitted_at?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "edu_attempts_assessment_id_fkey"
            columns: ["assessment_id"]
            isOneToOne: false
            referencedRelation: "edu_assessments"
            referencedColumns: ["id"]
          },
        ]
      }
      edu_bank_answers: {
        Row: {
          chosen: string
          course_slug: string | null
          created_at: string
          id: string
          is_correct: boolean
          mode: string
          question_id: string
          simulation_id: string | null
          time_ms: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          chosen: string
          course_slug?: string | null
          created_at?: string
          id?: string
          is_correct: boolean
          mode?: string
          question_id: string
          simulation_id?: string | null
          time_ms?: number
          user_id: string
        }
        Update: {
          chosen?: string
          course_slug?: string | null
          created_at?: string
          id?: string
          is_correct?: boolean
          mode?: string
          question_id?: string
          simulation_id?: string | null
          time_ms?: number
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "edu_bank_answers_question_id_fkey"
            columns: ["question_id"]
            isOneToOne: false
            referencedRelation: "edu_bank_questions"
            referencedColumns: ["id"]
          },
        ]
      }
      edu_bank_keys: {
        Row: {
          concept: string
          correct: string
          explanation: string
          question_id: string
        }
        ComputedFields: never
        Insert: {
          concept?: string
          correct: string
          explanation: string
          question_id: string
        }
        Update: {
          concept?: string
          correct?: string
          explanation?: string
          question_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "edu_bank_keys_question_id_fkey"
            columns: ["question_id"]
            isOneToOne: true
            referencedRelation: "edu_bank_questions"
            referencedColumns: ["id"]
          },
        ]
      }
      edu_bank_questions: {
        Row: {
          ano: number | null
          banca: string | null
          cargo: string | null
          concurso: string | null
          created_at: string
          derived_from: string[] | null
          derived_key: string | null
          difficulty: number
          group_key: string | null
          id: string
          item_number: number | null
          legal_source_id: string | null
          options: NonNullable<Json>
          origin: string
          source_note: string | null
          source_url: string | null
          status: string
          stem: string
          subject_slug: string
          topic: string
        }
        ComputedFields: never
        Insert: {
          ano?: number | null
          banca?: string | null
          cargo?: string | null
          concurso?: string | null
          created_at?: string
          derived_from?: string[] | null
          derived_key?: string | null
          difficulty?: number
          group_key?: string | null
          id?: string
          item_number?: number | null
          legal_source_id?: string | null
          options: NonNullable<Json>
          origin?: string
          source_note?: string | null
          source_url?: string | null
          status?: string
          stem: string
          subject_slug: string
          topic: string
        }
        Update: {
          ano?: number | null
          banca?: string | null
          cargo?: string | null
          concurso?: string | null
          created_at?: string
          derived_from?: string[] | null
          derived_key?: string | null
          difficulty?: number
          group_key?: string | null
          id?: string
          item_number?: number | null
          legal_source_id?: string | null
          options?: NonNullable<Json>
          origin?: string
          source_note?: string | null
          source_url?: string | null
          status?: string
          stem?: string
          subject_slug?: string
          topic?: string
        }
        Relationships: [
          {
            foreignKeyName: "edu_bank_questions_legal_source_id_fkey"
            columns: ["legal_source_id"]
            isOneToOne: false
            referencedRelation: "edu_legal_sources"
            referencedColumns: ["id"]
          },
        ]
      }
      edu_catalog_categories: {
        Row: {
          id: string
          name: string
          position: number
          slug: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          name: string
          position?: number
          slug: string
        }
        Update: {
          id?: string
          name?: string
          position?: number
          slug?: string
        }
        Relationships: []
      }
      edu_catalog_courses: {
        Row: {
          active: boolean
          cargo: string
          category_id: string
          description: string
          id: string
          position: number
          slug: string
          subjects: string[]
          title: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          cargo?: string
          category_id: string
          description?: string
          id?: string
          position?: number
          slug: string
          subjects?: string[]
          title: string
        }
        Update: {
          active?: boolean
          cargo?: string
          category_id?: string
          description?: string
          id?: string
          position?: number
          slug?: string
          subjects?: string[]
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "edu_catalog_courses_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "edu_catalog_categories"
            referencedColumns: ["id"]
          },
        ]
      }
      edu_catalog_subjects: {
        Row: {
          id: string
          legal: boolean
          modules: NonNullable<Json>
          name: string
          slug: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          legal?: boolean
          modules?: NonNullable<Json>
          name: string
          slug: string
        }
        Update: {
          id?: string
          legal?: boolean
          modules?: NonNullable<Json>
          name?: string
          slug?: string
        }
        Relationships: []
      }
      edu_content_flags: {
        Row: {
          content_id: string
          content_type: string
          created_at: string
          id: string
          legal_source_id: string | null
          reason: string
          resolved_at: string | null
          resolved_by: string | null
          status: string
        }
        ComputedFields: never
        Insert: {
          content_id: string
          content_type: string
          created_at?: string
          id?: string
          legal_source_id?: string | null
          reason: string
          resolved_at?: string | null
          resolved_by?: string | null
          status?: string
        }
        Update: {
          content_id?: string
          content_type?: string
          created_at?: string
          id?: string
          legal_source_id?: string | null
          reason?: string
          resolved_at?: string | null
          resolved_by?: string | null
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "edu_content_flags_legal_source_id_fkey"
            columns: ["legal_source_id"]
            isOneToOne: false
            referencedRelation: "edu_legal_sources"
            referencedColumns: ["id"]
          },
        ]
      }
      edu_curriculum_nodes: {
        Row: {
          created_at: string
          id: string
          journey_id: string
          kind: string
          objective: string | null
          parent_id: string | null
          position: number
          prerequisite_ids: string[]
          title: string
          user_id: string
          weight: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          journey_id: string
          kind?: string
          objective?: string | null
          parent_id?: string | null
          position?: number
          prerequisite_ids?: string[]
          title: string
          user_id: string
          weight?: number
        }
        Update: {
          created_at?: string
          id?: string
          journey_id?: string
          kind?: string
          objective?: string | null
          parent_id?: string | null
          position?: number
          prerequisite_ids?: string[]
          title?: string
          user_id?: string
          weight?: number
        }
        Relationships: [
          {
            foreignKeyName: "edu_curriculum_nodes_journey_id_fkey"
            columns: ["journey_id"]
            isOneToOne: false
            referencedRelation: "edu_journeys"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "edu_curriculum_nodes_parent_id_fkey"
            columns: ["parent_id"]
            isOneToOne: false
            referencedRelation: "edu_curriculum_nodes"
            referencedColumns: ["id"]
          },
        ]
      }
      edu_dialog_state: {
        Row: {
          active_target_key: string | null
          difficulty_pref: string | null
          explain_depth: number
          last_intent: string | null
          last_topic: string | null
          pedagogical_context: NonNullable<Json>
          pending_slot: string | null
          queue: NonNullable<Json>
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          active_target_key?: string | null
          difficulty_pref?: string | null
          explain_depth?: number
          last_intent?: string | null
          last_topic?: string | null
          pedagogical_context?: NonNullable<Json>
          pending_slot?: string | null
          queue?: NonNullable<Json>
          updated_at?: string
          user_id: string
        }
        Update: {
          active_target_key?: string | null
          difficulty_pref?: string | null
          explain_depth?: number
          last_intent?: string | null
          last_topic?: string | null
          pedagogical_context?: NonNullable<Json>
          pending_slot?: string | null
          queue?: NonNullable<Json>
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      edu_difficulties: {
        Row: {
          detected_at: string
          evidence: NonNullable<Json>
          id: string
          journey_id: string
          node_id: string | null
          resolved_at: string | null
          severity: number
          status: string
          topic: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          detected_at?: string
          evidence?: NonNullable<Json>
          id?: string
          journey_id: string
          node_id?: string | null
          resolved_at?: string | null
          severity?: number
          status?: string
          topic: string
          user_id: string
        }
        Update: {
          detected_at?: string
          evidence?: NonNullable<Json>
          id?: string
          journey_id?: string
          node_id?: string | null
          resolved_at?: string | null
          severity?: number
          status?: string
          topic?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "edu_difficulties_journey_id_fkey"
            columns: ["journey_id"]
            isOneToOne: false
            referencedRelation: "edu_journeys"
            referencedColumns: ["id"]
          },
        ]
      }
      edu_events: {
        Row: {
          created_at: string
          id: string
          journey_id: string | null
          latency_ms: number | null
          level: string
          module: string
          payload: NonNullable<Json>
          type: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          journey_id?: string | null
          latency_ms?: number | null
          level?: string
          module?: string
          payload?: NonNullable<Json>
          type: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          journey_id?: string | null
          latency_ms?: number | null
          level?: string
          module?: string
          payload?: NonNullable<Json>
          type?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "edu_events_journey_id_fkey"
            columns: ["journey_id"]
            isOneToOne: false
            referencedRelation: "edu_journeys"
            referencedColumns: ["id"]
          },
        ]
      }
      edu_exam_paper_questions: {
        Row: {
          paper_id: string
          position: number
          question_id: string
        }
        ComputedFields: never
        Insert: {
          paper_id: string
          position: number
          question_id: string
        }
        Update: {
          paper_id?: string
          position?: number
          question_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "edu_exam_paper_questions_paper_id_fkey"
            columns: ["paper_id"]
            isOneToOne: false
            referencedRelation: "edu_exam_papers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "edu_exam_paper_questions_question_id_fkey"
            columns: ["question_id"]
            isOneToOne: false
            referencedRelation: "edu_bank_questions"
            referencedColumns: ["id"]
          },
        ]
      }
      edu_exam_papers: {
        Row: {
          ano: number
          banca: string
          cargo: string
          concurso: string
          created_at: string
          duration_min: number | null
          id: string
          rules: string | null
          source_url: string
          title: string
          validated: boolean
        }
        ComputedFields: never
        Insert: {
          ano: number
          banca: string
          cargo: string
          concurso: string
          created_at?: string
          duration_min?: number | null
          id?: string
          rules?: string | null
          source_url: string
          title: string
          validated?: boolean
        }
        Update: {
          ano?: number
          banca?: string
          cargo?: string
          concurso?: string
          created_at?: string
          duration_min?: number | null
          id?: string
          rules?: string | null
          source_url?: string
          title?: string
          validated?: boolean
        }
        Relationships: []
      }
      edu_gamification: {
        Row: {
          achievements: string[]
          best_streak: number
          last_day: string | null
          plan: Json | null
          selected_course: string | null
          streak: number
          updated_at: string
          user_id: string
          xp: number
        }
        ComputedFields: never
        Insert: {
          achievements?: string[]
          best_streak?: number
          last_day?: string | null
          plan?: Json | null
          selected_course?: string | null
          streak?: number
          updated_at?: string
          user_id: string
          xp?: number
        }
        Update: {
          achievements?: string[]
          best_streak?: number
          last_day?: string | null
          plan?: Json | null
          selected_course?: string | null
          streak?: number
          updated_at?: string
          user_id?: string
          xp?: number
        }
        Relationships: []
      }
      edu_intent_events: {
        Row: {
          action: string | null
          confidence: NonNullable<Json>
          created_at: string
          entities: NonNullable<Json>
          id: string
          intents: NonNullable<Json>
          message: string
          result: NonNullable<Json>
          user_id: string
        }
        ComputedFields: never
        Insert: {
          action?: string | null
          confidence?: NonNullable<Json>
          created_at?: string
          entities?: NonNullable<Json>
          id?: string
          intents?: NonNullable<Json>
          message: string
          result?: NonNullable<Json>
          user_id: string
        }
        Update: {
          action?: string | null
          confidence?: NonNullable<Json>
          created_at?: string
          entities?: NonNullable<Json>
          id?: string
          intents?: NonNullable<Json>
          message?: string
          result?: NonNullable<Json>
          user_id?: string
        }
        Relationships: []
      }
      edu_journeys: {
        Row: {
          area: string | null
          catalog_course_slug: string | null
          category: string
          cover_author: string | null
          cover_error: string | null
          cover_license: string | null
          cover_path: string | null
          cover_prompt: string | null
          cover_query: string | null
          cover_source_name: string | null
          cover_source_url: string | null
          cover_status: string
          cover_version: number
          created_at: string
          curriculum_confirmed: boolean
          description: string | null
          duration_days: number | null
          end_date: string | null
          exam_date: string | null
          goal: string
          id: string
          minutes_per_day: number
          next_action: NonNullable<Json>
          plan_status: string
          prep_type: string | null
          priority: string
          profile: NonNullable<Json>
          start_date: string | null
          state: string
          study_minutes: number
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          area?: string | null
          catalog_course_slug?: string | null
          category?: string
          cover_author?: string | null
          cover_error?: string | null
          cover_license?: string | null
          cover_path?: string | null
          cover_prompt?: string | null
          cover_query?: string | null
          cover_source_name?: string | null
          cover_source_url?: string | null
          cover_status?: string
          cover_version?: number
          created_at?: string
          curriculum_confirmed?: boolean
          description?: string | null
          duration_days?: number | null
          end_date?: string | null
          exam_date?: string | null
          goal: string
          id?: string
          minutes_per_day?: number
          next_action?: NonNullable<Json>
          plan_status?: string
          prep_type?: string | null
          priority?: string
          profile?: NonNullable<Json>
          start_date?: string | null
          state?: string
          study_minutes?: number
          updated_at?: string
          user_id: string
        }
        Update: {
          area?: string | null
          catalog_course_slug?: string | null
          category?: string
          cover_author?: string | null
          cover_error?: string | null
          cover_license?: string | null
          cover_path?: string | null
          cover_prompt?: string | null
          cover_query?: string | null
          cover_source_name?: string | null
          cover_source_url?: string | null
          cover_status?: string
          cover_version?: number
          created_at?: string
          curriculum_confirmed?: boolean
          description?: string | null
          duration_days?: number | null
          end_date?: string | null
          exam_date?: string | null
          goal?: string
          id?: string
          minutes_per_day?: number
          next_action?: NonNullable<Json>
          plan_status?: string
          prep_type?: string | null
          priority?: string
          profile?: NonNullable<Json>
          start_date?: string | null
          state?: string
          study_minutes?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      edu_learner_profiles: {
        Row: {
          availability: NonNullable<Json>
          category: string
          created_at: string
          deadline: string | null
          declared_level: string | null
          difficulties: NonNullable<Json>
          experience: string | null
          field_sources: NonNullable<Json>
          goal: string | null
          id: string
          journey_id: string | null
          minutes_per_day: number | null
          no_deadline: boolean
          preferences: NonNullable<Json>
          target_course: string | null
          target_key: string
          target_label: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          availability?: NonNullable<Json>
          category?: string
          created_at?: string
          deadline?: string | null
          declared_level?: string | null
          difficulties?: NonNullable<Json>
          experience?: string | null
          field_sources?: NonNullable<Json>
          goal?: string | null
          id?: string
          journey_id?: string | null
          minutes_per_day?: number | null
          no_deadline?: boolean
          preferences?: NonNullable<Json>
          target_course?: string | null
          target_key: string
          target_label: string
          updated_at?: string
          user_id: string
        }
        Update: {
          availability?: NonNullable<Json>
          category?: string
          created_at?: string
          deadline?: string | null
          declared_level?: string | null
          difficulties?: NonNullable<Json>
          experience?: string | null
          field_sources?: NonNullable<Json>
          goal?: string | null
          id?: string
          journey_id?: string | null
          minutes_per_day?: number | null
          no_deadline?: boolean
          preferences?: NonNullable<Json>
          target_course?: string | null
          target_key?: string
          target_label?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "edu_learner_profiles_journey_id_fkey"
            columns: ["journey_id"]
            isOneToOne: false
            referencedRelation: "edu_journeys"
            referencedColumns: ["id"]
          },
        ]
      }
      edu_legal_sources: {
        Row: {
          checked_at: string
          id: string
          reference: string
          slug: string
          status: string
          title: string
          url: string
          version: string
        }
        ComputedFields: never
        Insert: {
          checked_at: string
          id?: string
          reference: string
          slug: string
          status?: string
          title: string
          url: string
          version: string
        }
        Update: {
          checked_at?: string
          id?: string
          reference?: string
          slug?: string
          status?: string
          title?: string
          url?: string
          version?: string
        }
        Relationships: []
      }
      edu_lesson_feedback: {
        Row: {
          comment: string | null
          created_at: string
          id: string
          journey_id: string
          lesson_id: string
          rating: number
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          comment?: string | null
          created_at?: string
          id?: string
          journey_id: string
          lesson_id: string
          rating: number
          updated_at?: string
          user_id: string
        }
        Update: {
          comment?: string | null
          created_at?: string
          id?: string
          journey_id?: string
          lesson_id?: string
          rating?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "edu_lesson_feedback_journey_id_fkey"
            columns: ["journey_id"]
            isOneToOne: false
            referencedRelation: "edu_journeys"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "edu_lesson_feedback_lesson_id_fkey"
            columns: ["lesson_id"]
            isOneToOne: false
            referencedRelation: "edu_lessons"
            referencedColumns: ["id"]
          },
        ]
      }
      edu_lesson_sessions: {
        Row: {
          active_seconds: number
          ended_at: string | null
          id: string
          journey_id: string | null
          last_beat_at: string
          lesson_id: string
          pauses: number
          started_at: string
          status: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          active_seconds?: number
          ended_at?: string | null
          id?: string
          journey_id?: string | null
          last_beat_at?: string
          lesson_id: string
          pauses?: number
          started_at?: string
          status?: string
          user_id: string
        }
        Update: {
          active_seconds?: number
          ended_at?: string | null
          id?: string
          journey_id?: string | null
          last_beat_at?: string
          lesson_id?: string
          pauses?: number
          started_at?: string
          status?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "edu_lesson_sessions_journey_id_fkey"
            columns: ["journey_id"]
            isOneToOne: false
            referencedRelation: "edu_journeys"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "edu_lesson_sessions_lesson_id_fkey"
            columns: ["lesson_id"]
            isOneToOne: false
            referencedRelation: "edu_lessons"
            referencedColumns: ["id"]
          },
        ]
      }
      edu_lessons: {
        Row: {
          active_seconds: number
          completed_at: string | null
          created_at: string
          drafts: NonNullable<Json>
          id: string
          journey_id: string
          last_seen_at: string | null
          node_id: string
          paused_at: string | null
          progress_pct: number
          sections: NonNullable<Json>
          size: string
          status: string
          step: number
          strategy: string
          user_id: string
          video_position: number
        }
        ComputedFields: never
        Insert: {
          active_seconds?: number
          completed_at?: string | null
          created_at?: string
          drafts?: NonNullable<Json>
          id?: string
          journey_id: string
          last_seen_at?: string | null
          node_id: string
          paused_at?: string | null
          progress_pct?: number
          sections?: NonNullable<Json>
          size?: string
          status?: string
          step?: number
          strategy?: string
          user_id: string
          video_position?: number
        }
        Update: {
          active_seconds?: number
          completed_at?: string | null
          created_at?: string
          drafts?: NonNullable<Json>
          id?: string
          journey_id?: string
          last_seen_at?: string | null
          node_id?: string
          paused_at?: string | null
          progress_pct?: number
          sections?: NonNullable<Json>
          size?: string
          status?: string
          step?: number
          strategy?: string
          user_id?: string
          video_position?: number
        }
        Relationships: [
          {
            foreignKeyName: "edu_lessons_journey_id_fkey"
            columns: ["journey_id"]
            isOneToOne: false
            referencedRelation: "edu_journeys"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "edu_lessons_node_id_fkey"
            columns: ["node_id"]
            isOneToOne: false
            referencedRelation: "edu_curriculum_nodes"
            referencedColumns: ["id"]
          },
        ]
      }
      edu_mastery: {
        Row: {
          attempts: number
          correct: number
          ease: number
          error_streak: number
          estimated_level: string
          id: string
          interval_days: number
          journey_id: string
          last_studied_at: string | null
          mastery: number
          next_intervention: NonNullable<Json>
          next_review_at: string | null
          node_id: string
          self_difficulty: number | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          attempts?: number
          correct?: number
          ease?: number
          error_streak?: number
          estimated_level?: string
          id?: string
          interval_days?: number
          journey_id: string
          last_studied_at?: string | null
          mastery?: number
          next_intervention?: NonNullable<Json>
          next_review_at?: string | null
          node_id: string
          self_difficulty?: number | null
          user_id: string
        }
        Update: {
          attempts?: number
          correct?: number
          ease?: number
          error_streak?: number
          estimated_level?: string
          id?: string
          interval_days?: number
          journey_id?: string
          last_studied_at?: string | null
          mastery?: number
          next_intervention?: NonNullable<Json>
          next_review_at?: string | null
          node_id?: string
          self_difficulty?: number | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "edu_mastery_journey_id_fkey"
            columns: ["journey_id"]
            isOneToOne: false
            referencedRelation: "edu_journeys"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "edu_mastery_node_id_fkey"
            columns: ["node_id"]
            isOneToOne: false
            referencedRelation: "edu_curriculum_nodes"
            referencedColumns: ["id"]
          },
        ]
      }
      edu_plan_items: {
        Row: {
          completed_at: string | null
          context: NonNullable<Json>
          created_at: string
          day: string
          id: string
          journey_id: string
          kind: string
          minutes: number
          node_id: string | null
          plan_version: number
          state: string
          status: string
          title: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          completed_at?: string | null
          context?: NonNullable<Json>
          created_at?: string
          day: string
          id?: string
          journey_id: string
          kind: string
          minutes?: number
          node_id?: string | null
          plan_version?: number
          state?: string
          status?: string
          title: string
          user_id: string
        }
        Update: {
          completed_at?: string | null
          context?: NonNullable<Json>
          created_at?: string
          day?: string
          id?: string
          journey_id?: string
          kind?: string
          minutes?: number
          node_id?: string | null
          plan_version?: number
          state?: string
          status?: string
          title?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "edu_plan_items_journey_id_fkey"
            columns: ["journey_id"]
            isOneToOne: false
            referencedRelation: "edu_journeys"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "edu_plan_items_node_id_fkey"
            columns: ["node_id"]
            isOneToOne: false
            referencedRelation: "edu_curriculum_nodes"
            referencedColumns: ["id"]
          },
        ]
      }
      edu_question_keys: {
        Row: {
          correct_answer: string
          criteria: NonNullable<Json>
          explanation: string | null
          hint: string | null
          question_id: string
        }
        ComputedFields: never
        Insert: {
          correct_answer: string
          criteria?: NonNullable<Json>
          explanation?: string | null
          hint?: string | null
          question_id: string
        }
        Update: {
          correct_answer?: string
          criteria?: NonNullable<Json>
          explanation?: string | null
          hint?: string | null
          question_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "edu_question_keys_question_id_fkey"
            columns: ["question_id"]
            isOneToOne: true
            referencedRelation: "edu_questions"
            referencedColumns: ["id"]
          },
        ]
      }
      edu_questions: {
        Row: {
          created_at: string
          difficulty: number
          id: string
          journey_id: string | null
          learning_objective: string | null
          node_id: string | null
          options: NonNullable<Json>
          pedagogical_metadata: NonNullable<Json>
          question_key: string
          question_type: string
          skill: string | null
          source: string | null
          stem: string
          subject: string | null
          subtopic: string | null
          tags: string[]
          topic: string | null
          used: boolean
          user_id: string
          validation_report: NonNullable<Json>
          validation_status: string
          version: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          difficulty?: number
          id?: string
          journey_id?: string | null
          learning_objective?: string | null
          node_id?: string | null
          options?: NonNullable<Json>
          pedagogical_metadata?: NonNullable<Json>
          question_key?: string
          question_type?: string
          skill?: string | null
          source?: string | null
          stem: string
          subject?: string | null
          subtopic?: string | null
          tags?: string[]
          topic?: string | null
          used?: boolean
          user_id: string
          validation_report?: NonNullable<Json>
          validation_status?: string
          version?: number
        }
        Update: {
          created_at?: string
          difficulty?: number
          id?: string
          journey_id?: string | null
          learning_objective?: string | null
          node_id?: string | null
          options?: NonNullable<Json>
          pedagogical_metadata?: NonNullable<Json>
          question_key?: string
          question_type?: string
          skill?: string | null
          source?: string | null
          stem?: string
          subject?: string | null
          subtopic?: string | null
          tags?: string[]
          topic?: string | null
          used?: boolean
          user_id?: string
          validation_report?: NonNullable<Json>
          validation_status?: string
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "edu_questions_journey_id_fkey"
            columns: ["journey_id"]
            isOneToOne: false
            referencedRelation: "edu_journeys"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "edu_questions_node_id_fkey"
            columns: ["node_id"]
            isOneToOne: false
            referencedRelation: "edu_curriculum_nodes"
            referencedColumns: ["id"]
          },
        ]
      }
      edu_reviews: {
        Row: {
          attempt_id: string | null
          completed_at: string | null
          created_at: string
          due_date: string
          id: string
          journey_id: string
          node_id: string | null
          reason: string | null
          review_count: number
          status: string
          summary: string | null
          title: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          attempt_id?: string | null
          completed_at?: string | null
          created_at?: string
          due_date?: string
          id?: string
          journey_id: string
          node_id?: string | null
          reason?: string | null
          review_count?: number
          status?: string
          summary?: string | null
          title: string
          user_id: string
        }
        Update: {
          attempt_id?: string | null
          completed_at?: string | null
          created_at?: string
          due_date?: string
          id?: string
          journey_id?: string
          node_id?: string | null
          reason?: string | null
          review_count?: number
          status?: string
          summary?: string | null
          title?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "edu_reviews_journey_id_fkey"
            columns: ["journey_id"]
            isOneToOne: false
            referencedRelation: "edu_journeys"
            referencedColumns: ["id"]
          },
        ]
      }
      edu_simulations: {
        Row: {
          config: NonNullable<Json>
          correct: number | null
          course_slug: string | null
          duration_s: number | null
          finished_at: string | null
          id: string
          mode: string
          paper_id: string | null
          question_ids: string[]
          result: Json | null
          started_at: string
          total: number | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          config?: NonNullable<Json>
          correct?: number | null
          course_slug?: string | null
          duration_s?: number | null
          finished_at?: string | null
          id?: string
          mode?: string
          paper_id?: string | null
          question_ids?: string[]
          result?: Json | null
          started_at?: string
          total?: number | null
          user_id: string
        }
        Update: {
          config?: NonNullable<Json>
          correct?: number | null
          course_slug?: string | null
          duration_s?: number | null
          finished_at?: string | null
          id?: string
          mode?: string
          paper_id?: string | null
          question_ids?: string[]
          result?: Json | null
          started_at?: string
          total?: number | null
          user_id?: string
        }
        Relationships: []
      }
      edu_sources: {
        Row: {
          conflict: string | null
          excerpt: string | null
          id: string
          journey_id: string
          kind: string
          node_id: string | null
          retrieved_at: string
          title: string
          url: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          conflict?: string | null
          excerpt?: string | null
          id?: string
          journey_id: string
          kind?: string
          node_id?: string | null
          retrieved_at?: string
          title: string
          url?: string | null
          user_id: string
        }
        Update: {
          conflict?: string | null
          excerpt?: string | null
          id?: string
          journey_id?: string
          kind?: string
          node_id?: string | null
          retrieved_at?: string
          title?: string
          url?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "edu_sources_journey_id_fkey"
            columns: ["journey_id"]
            isOneToOne: false
            referencedRelation: "edu_journeys"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "edu_sources_node_id_fkey"
            columns: ["node_id"]
            isOneToOne: false
            referencedRelation: "edu_curriculum_nodes"
            referencedColumns: ["id"]
          },
        ]
      }
      edu_video_progress: {
        Row: {
          completed_at: string | null
          id: string
          lesson_id: string | null
          percent: number
          position_seconds: number
          started_at: string | null
          status: string
          updated_at: string
          user_id: string
          video_id: string
        }
        ComputedFields: never
        Insert: {
          completed_at?: string | null
          id?: string
          lesson_id?: string | null
          percent?: number
          position_seconds?: number
          started_at?: string | null
          status?: string
          updated_at?: string
          user_id: string
          video_id: string
        }
        Update: {
          completed_at?: string | null
          id?: string
          lesson_id?: string | null
          percent?: number
          position_seconds?: number
          started_at?: string | null
          status?: string
          updated_at?: string
          user_id?: string
          video_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "edu_video_progress_lesson_id_fkey"
            columns: ["lesson_id"]
            isOneToOne: false
            referencedRelation: "edu_lessons"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "edu_video_progress_video_id_fkey"
            columns: ["video_id"]
            isOneToOne: false
            referencedRelation: "edu_videos"
            referencedColumns: ["id"]
          },
        ]
      }
      edu_videos: {
        Row: {
          channel: string | null
          created_at: string
          editorial_role: string | null
          id: string
          journey_id: string
          lesson_id: string | null
          node_id: string | null
          relevance: number | null
          sort_order: number
          title: string
          url: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          channel?: string | null
          created_at?: string
          editorial_role?: string | null
          id?: string
          journey_id: string
          lesson_id?: string | null
          node_id?: string | null
          relevance?: number | null
          sort_order?: number
          title: string
          url: string
          user_id: string
        }
        Update: {
          channel?: string | null
          created_at?: string
          editorial_role?: string | null
          id?: string
          journey_id?: string
          lesson_id?: string | null
          node_id?: string | null
          relevance?: number | null
          sort_order?: number
          title?: string
          url?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "edu_videos_journey_id_fkey"
            columns: ["journey_id"]
            isOneToOne: false
            referencedRelation: "edu_journeys"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "edu_videos_node_id_fkey"
            columns: ["node_id"]
            isOneToOne: false
            referencedRelation: "edu_curriculum_nodes"
            referencedColumns: ["id"]
          },
        ]
      }
      email_events: {
        Row: {
          attempts: number
          created_at: string
          email: string
          error_message: string | null
          event_type: string
          failed_at: string | null
          id: string
          payload: NonNullable<Json>
          provider: string
          provider_message_id: string | null
          reference_id: string
          scheduled_date: string | null
          scheduled_for: string
          sent_at: string | null
          status: string
          template_key: string
          updated_at: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          attempts?: number
          created_at?: string
          email: string
          error_message?: string | null
          event_type: string
          failed_at?: string | null
          id?: string
          payload?: NonNullable<Json>
          provider?: string
          provider_message_id?: string | null
          reference_id?: string
          scheduled_date?: string | null
          scheduled_for?: string
          sent_at?: string | null
          status?: string
          template_key: string
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          attempts?: number
          created_at?: string
          email?: string
          error_message?: string | null
          event_type?: string
          failed_at?: string | null
          id?: string
          payload?: NonNullable<Json>
          provider?: string
          provider_message_id?: string | null
          reference_id?: string
          scheduled_date?: string | null
          scheduled_for?: string
          sent_at?: string | null
          status?: string
          template_key?: string
          updated_at?: string
          user_id?: string | null
        }
        Relationships: []
      }
      email_inbound_events: {
        Row: {
          attempts: number
          created_at: string
          error: string | null
          event_id: string
          event_type: string
          from_email: string
          from_name: string | null
          id: string
          message_id: string | null
          payload: NonNullable<Json>
          processed_at: string | null
          received_at: string
          status: string
          subject: string
          thread_id: string | null
          to_emails: string[]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          attempts?: number
          created_at?: string
          error?: string | null
          event_id: string
          event_type?: string
          from_email?: string
          from_name?: string | null
          id?: string
          message_id?: string | null
          payload?: NonNullable<Json>
          processed_at?: string | null
          received_at?: string
          status?: string
          subject?: string
          thread_id?: string | null
          to_emails?: string[]
          updated_at?: string
        }
        Update: {
          attempts?: number
          created_at?: string
          error?: string | null
          event_id?: string
          event_type?: string
          from_email?: string
          from_name?: string | null
          id?: string
          message_id?: string | null
          payload?: NonNullable<Json>
          processed_at?: string | null
          received_at?: string
          status?: string
          subject?: string
          thread_id?: string | null
          to_emails?: string[]
          updated_at?: string
        }
        Relationships: []
      }
      execution_policies: {
        Row: {
          applies_to: string
          blocking: boolean
          id: string
          name: string
          slug: string
          statement: string
        }
        ComputedFields: never
        Insert: {
          applies_to?: string
          blocking?: boolean
          id?: string
          name: string
          slug: string
          statement: string
        }
        Update: {
          applies_to?: string
          blocking?: boolean
          id?: string
          name?: string
          slug?: string
          statement?: string
        }
        Relationships: []
      }
      favorites: {
        Row: {
          created_at: string
          id: string
          resource_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          resource_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          resource_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "favorites_resource_id_fkey"
            columns: ["resource_id"]
            isOneToOne: false
            referencedRelation: "resource_items"
            referencedColumns: ["id"]
          },
        ]
      }
      finance_analyses: {
        Row: {
          analysis_result: Json | null
          bank_name: string | null
          created_at: string | null
          document_id: string | null
          file_name: string | null
          file_url: string | null
          id: string
          period: string | null
          period_end: string | null
          period_start: string | null
          processing_status: string | null
          raw_data: Json | null
          status: string
          tx_count: number | null
          updated_at: string | null
          user_id: string
          warnings: Json | null
        }
        ComputedFields: never
        Insert: {
          analysis_result?: Json | null
          bank_name?: string | null
          created_at?: string | null
          document_id?: string | null
          file_name?: string | null
          file_url?: string | null
          id?: string
          period?: string | null
          period_end?: string | null
          period_start?: string | null
          processing_status?: string | null
          raw_data?: Json | null
          status?: string
          tx_count?: number | null
          updated_at?: string | null
          user_id: string
          warnings?: Json | null
        }
        Update: {
          analysis_result?: Json | null
          bank_name?: string | null
          created_at?: string | null
          document_id?: string | null
          file_name?: string | null
          file_url?: string | null
          id?: string
          period?: string | null
          period_end?: string | null
          period_start?: string | null
          processing_status?: string | null
          raw_data?: Json | null
          status?: string
          tx_count?: number | null
          updated_at?: string | null
          user_id?: string
          warnings?: Json | null
        }
        Relationships: [
          {
            foreignKeyName: "finance_analyses_document_id_fkey"
            columns: ["document_id"]
            isOneToOne: false
            referencedRelation: "finance_documents"
            referencedColumns: ["id"]
          },
        ]
      }
      finance_documents: {
        Row: {
          checksum: string | null
          created_at: string
          detected_format: string | null
          file_name: string
          file_size: number | null
          id: string
          mime_type: string | null
          ocr_used: boolean
          page_count: number | null
          processing_error: string | null
          processing_status: string
          storage_path: string | null
          updated_at: string
          uploaded_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          checksum?: string | null
          created_at?: string
          detected_format?: string | null
          file_name: string
          file_size?: number | null
          id?: string
          mime_type?: string | null
          ocr_used?: boolean
          page_count?: number | null
          processing_error?: string | null
          processing_status?: string
          storage_path?: string | null
          updated_at?: string
          uploaded_at?: string
          user_id: string
        }
        Update: {
          checksum?: string | null
          created_at?: string
          detected_format?: string | null
          file_name?: string
          file_size?: number | null
          id?: string
          mime_type?: string | null
          ocr_used?: boolean
          page_count?: number | null
          processing_error?: string | null
          processing_status?: string
          storage_path?: string | null
          updated_at?: string
          uploaded_at?: string
          user_id?: string
        }
        Relationships: []
      }
      finance_usage: {
        Row: {
          created_at: string | null
          last_reset_at: string | null
          total_limit: number | null
          updated_at: string | null
          used_count: number | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          last_reset_at?: string | null
          total_limit?: number | null
          updated_at?: string | null
          used_count?: number | null
          user_id: string
        }
        Update: {
          created_at?: string | null
          last_reset_at?: string | null
          total_limit?: number | null
          updated_at?: string | null
          used_count?: number | null
          user_id?: string
        }
        Relationships: []
      }
      financial_accounts: {
        Row: {
          balance: number | null
          balance_source: string
          balance_updated_at: string | null
          cdi_percentage: number | null
          connection_id: string | null
          created_at: string
          currency: string
          external_account_id: string | null
          fixed_rate: number | null
          holder_name: string | null
          id: string
          initial_balance: number | null
          initial_balance_date: string | null
          institution_name: string | null
          kind: string
          last_calculated_at: string | null
          last_synced_at: string | null
          masked_number: string | null
          name: string
          status: string
          updated_at: string
          user_id: string
          workspace_id: string | null
          yield_enabled: boolean
          yield_note: string | null
          yield_type: string | null
        }
        ComputedFields: never
        Insert: {
          balance?: number | null
          balance_source?: string
          balance_updated_at?: string | null
          cdi_percentage?: number | null
          connection_id?: string | null
          created_at?: string
          currency?: string
          external_account_id?: string | null
          fixed_rate?: number | null
          holder_name?: string | null
          id?: string
          initial_balance?: number | null
          initial_balance_date?: string | null
          institution_name?: string | null
          kind?: string
          last_calculated_at?: string | null
          last_synced_at?: string | null
          masked_number?: string | null
          name?: string
          status?: string
          updated_at?: string
          user_id: string
          workspace_id?: string | null
          yield_enabled?: boolean
          yield_note?: string | null
          yield_type?: string | null
        }
        Update: {
          balance?: number | null
          balance_source?: string
          balance_updated_at?: string | null
          cdi_percentage?: number | null
          connection_id?: string | null
          created_at?: string
          currency?: string
          external_account_id?: string | null
          fixed_rate?: number | null
          holder_name?: string | null
          id?: string
          initial_balance?: number | null
          initial_balance_date?: string | null
          institution_name?: string | null
          kind?: string
          last_calculated_at?: string | null
          last_synced_at?: string | null
          masked_number?: string | null
          name?: string
          status?: string
          updated_at?: string
          user_id?: string
          workspace_id?: string | null
          yield_enabled?: boolean
          yield_note?: string | null
          yield_type?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "financial_accounts_connection_id_fkey"
            columns: ["connection_id"]
            isOneToOne: false
            referencedRelation: "financial_connections"
            referencedColumns: ["id"]
          },
        ]
      }
      financial_alerts: {
        Row: {
          alert_type: string
          budget_id: string | null
          created_at: string
          dedupe_key: string
          email_status: string
          id: string
          message: string
          metadata: NonNullable<Json>
          priority: string
          read_at: string | null
          title: string
          transaction_id: string | null
          updated_at: string
          user_id: string
          workspace_id: string | null
        }
        ComputedFields: never
        Insert: {
          alert_type: string
          budget_id?: string | null
          created_at?: string
          dedupe_key: string
          email_status?: string
          id?: string
          message: string
          metadata?: NonNullable<Json>
          priority?: string
          read_at?: string | null
          title: string
          transaction_id?: string | null
          updated_at?: string
          user_id: string
          workspace_id?: string | null
        }
        Update: {
          alert_type?: string
          budget_id?: string | null
          created_at?: string
          dedupe_key?: string
          email_status?: string
          id?: string
          message?: string
          metadata?: NonNullable<Json>
          priority?: string
          read_at?: string | null
          title?: string
          transaction_id?: string | null
          updated_at?: string
          user_id?: string
          workspace_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "financial_alerts_budget_id_fkey"
            columns: ["budget_id"]
            isOneToOne: false
            referencedRelation: "financial_budgets"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "financial_alerts_transaction_id_fkey"
            columns: ["transaction_id"]
            isOneToOne: false
            referencedRelation: "financial_transactions"
            referencedColumns: ["id"]
          },
        ]
      }
      financial_budgets: {
        Row: {
          active: boolean
          alert_at: number
          amount: number
          category_id: string | null
          created_at: string
          id: string
          name: string | null
          period: string
          updated_at: string
          user_id: string
          warn_at: number
          workspace_id: string | null
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          alert_at?: number
          amount: number
          category_id?: string | null
          created_at?: string
          id?: string
          name?: string | null
          period?: string
          updated_at?: string
          user_id: string
          warn_at?: number
          workspace_id?: string | null
        }
        Update: {
          active?: boolean
          alert_at?: number
          amount?: number
          category_id?: string | null
          created_at?: string
          id?: string
          name?: string | null
          period?: string
          updated_at?: string
          user_id?: string
          warn_at?: number
          workspace_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "financial_budgets_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "financial_categories"
            referencedColumns: ["id"]
          },
        ]
      }
      financial_cards: {
        Row: {
          account_id: string | null
          available_limit: number | null
          brand: string | null
          connection_id: string | null
          created_at: string
          credit_limit: number | null
          external_card_id: string | null
          id: string
          institution_name: string | null
          kind: string
          last_synced_at: string | null
          masked_number: string | null
          name: string
          status: string
          updated_at: string
          user_id: string
          workspace_id: string | null
        }
        ComputedFields: never
        Insert: {
          account_id?: string | null
          available_limit?: number | null
          brand?: string | null
          connection_id?: string | null
          created_at?: string
          credit_limit?: number | null
          external_card_id?: string | null
          id?: string
          institution_name?: string | null
          kind?: string
          last_synced_at?: string | null
          masked_number?: string | null
          name?: string
          status?: string
          updated_at?: string
          user_id: string
          workspace_id?: string | null
        }
        Update: {
          account_id?: string | null
          available_limit?: number | null
          brand?: string | null
          connection_id?: string | null
          created_at?: string
          credit_limit?: number | null
          external_card_id?: string | null
          id?: string
          institution_name?: string | null
          kind?: string
          last_synced_at?: string | null
          masked_number?: string | null
          name?: string
          status?: string
          updated_at?: string
          user_id?: string
          workspace_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "financial_cards_account_id_fkey"
            columns: ["account_id"]
            isOneToOne: false
            referencedRelation: "financial_accounts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "financial_cards_connection_id_fkey"
            columns: ["connection_id"]
            isOneToOne: false
            referencedRelation: "financial_connections"
            referencedColumns: ["id"]
          },
        ]
      }
      financial_categories: {
        Row: {
          color: string | null
          created_at: string
          essential: boolean
          id: string
          is_default: boolean
          name: string
          parent_id: string | null
          slug: string
          updated_at: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          color?: string | null
          created_at?: string
          essential?: boolean
          id?: string
          is_default?: boolean
          name: string
          parent_id?: string | null
          slug: string
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          color?: string | null
          created_at?: string
          essential?: boolean
          id?: string
          is_default?: boolean
          name?: string
          parent_id?: string | null
          slug?: string
          updated_at?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "financial_categories_parent_id_fkey"
            columns: ["parent_id"]
            isOneToOne: false
            referencedRelation: "financial_categories"
            referencedColumns: ["id"]
          },
        ]
      }
      financial_category_rules: {
        Row: {
          category_id: string
          created_at: string
          hits: number
          id: string
          pattern: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          category_id: string
          created_at?: string
          hits?: number
          id?: string
          pattern: string
          updated_at?: string
          user_id: string
        }
        Update: {
          category_id?: string
          created_at?: string
          hits?: number
          id?: string
          pattern?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "financial_category_rules_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "financial_categories"
            referencedColumns: ["id"]
          },
        ]
      }
      financial_connect_sessions: {
        Row: {
          connection_id: string | null
          created_at: string
          error: string | null
          expires_at: string
          id: string
          institution_name: string | null
          provider: string
          provider_item_id: string | null
          state: string
          status: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          connection_id?: string | null
          created_at?: string
          error?: string | null
          expires_at?: string
          id?: string
          institution_name?: string | null
          provider?: string
          provider_item_id?: string | null
          state: string
          status?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          connection_id?: string | null
          created_at?: string
          error?: string | null
          expires_at?: string
          id?: string
          institution_name?: string | null
          provider?: string
          provider_item_id?: string | null
          state?: string
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      financial_connections: {
        Row: {
          consent_granted_at: string | null
          consent_scopes: string[]
          created_at: string
          id: string
          institution_id: string | null
          institution_name: string
          last_error: string | null
          last_synced_at: string | null
          provider: string
          provider_item_id: string | null
          revoked_at: string | null
          secret_ref: string | null
          status: string
          sync_attempts: number
          updated_at: string
          user_id: string
          workspace_id: string | null
        }
        ComputedFields: never
        Insert: {
          consent_granted_at?: string | null
          consent_scopes?: string[]
          created_at?: string
          id?: string
          institution_id?: string | null
          institution_name?: string
          last_error?: string | null
          last_synced_at?: string | null
          provider?: string
          provider_item_id?: string | null
          revoked_at?: string | null
          secret_ref?: string | null
          status?: string
          sync_attempts?: number
          updated_at?: string
          user_id: string
          workspace_id?: string | null
        }
        Update: {
          consent_granted_at?: string | null
          consent_scopes?: string[]
          created_at?: string
          id?: string
          institution_id?: string | null
          institution_name?: string
          last_error?: string | null
          last_synced_at?: string | null
          provider?: string
          provider_item_id?: string | null
          revoked_at?: string | null
          secret_ref?: string | null
          status?: string
          sync_attempts?: number
          updated_at?: string
          user_id?: string
          workspace_id?: string | null
        }
        Relationships: []
      }
      financial_goals: {
        Row: {
          created_at: string
          deadline: string | null
          id: string
          monthly_target: number | null
          saved_amount: number
          status: string
          target_amount: number
          title: string
          updated_at: string
          user_id: string
          workspace_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          deadline?: string | null
          id?: string
          monthly_target?: number | null
          saved_amount?: number
          status?: string
          target_amount: number
          title?: string
          updated_at?: string
          user_id: string
          workspace_id?: string | null
        }
        Update: {
          created_at?: string
          deadline?: string | null
          id?: string
          monthly_target?: number | null
          saved_amount?: number
          status?: string
          target_amount?: number
          title?: string
          updated_at?: string
          user_id?: string
          workspace_id?: string | null
        }
        Relationships: []
      }
      financial_insights: {
        Row: {
          body: string
          confidence: string
          created_at: string
          evidence: NonNullable<Json>
          generated_by: string
          id: string
          kind: string
          period_end: string
          period_start: string
          title: string
          user_id: string
          workspace_id: string | null
        }
        ComputedFields: never
        Insert: {
          body: string
          confidence?: string
          created_at?: string
          evidence?: NonNullable<Json>
          generated_by?: string
          id?: string
          kind?: string
          period_end: string
          period_start: string
          title: string
          user_id: string
          workspace_id?: string | null
        }
        Update: {
          body?: string
          confidence?: string
          created_at?: string
          evidence?: NonNullable<Json>
          generated_by?: string
          id?: string
          kind?: string
          period_end?: string
          period_start?: string
          title?: string
          user_id?: string
          workspace_id?: string | null
        }
        Relationships: []
      }
      financial_notification_preferences: {
        Row: {
          budget: boolean
          channel_email: boolean
          channel_internal: boolean
          created_at: string
          goals: boolean
          min_amount: number
          monthly_summary: boolean
          new_transaction: boolean
          pix: boolean
          recurring: boolean
          unusual_spending: boolean
          updated_at: string
          user_id: string
          weekly_summary: boolean
        }
        ComputedFields: never
        Insert: {
          budget?: boolean
          channel_email?: boolean
          channel_internal?: boolean
          created_at?: string
          goals?: boolean
          min_amount?: number
          monthly_summary?: boolean
          new_transaction?: boolean
          pix?: boolean
          recurring?: boolean
          unusual_spending?: boolean
          updated_at?: string
          user_id: string
          weekly_summary?: boolean
        }
        Update: {
          budget?: boolean
          channel_email?: boolean
          channel_internal?: boolean
          created_at?: string
          goals?: boolean
          min_amount?: number
          monthly_summary?: boolean
          new_transaction?: boolean
          pix?: boolean
          recurring?: boolean
          unusual_spending?: boolean
          updated_at?: string
          user_id?: string
          weekly_summary?: boolean
        }
        Relationships: []
      }
      financial_rate_history: {
        Row: {
          annual_rate: number | null
          daily_rate: number
          fetched_at: string
          id: string
          rate_code: string
          reference_date: string
          source: string
        }
        ComputedFields: never
        Insert: {
          annual_rate?: number | null
          daily_rate: number
          fetched_at?: string
          id?: string
          rate_code: string
          reference_date: string
          source: string
        }
        Update: {
          annual_rate?: number | null
          daily_rate?: number
          fetched_at?: string
          id?: string
          rate_code?: string
          reference_date?: string
          source?: string
        }
        Relationships: []
      }
      financial_recurring_transactions: {
        Row: {
          average_amount: number
          category_id: string | null
          confidence: string
          created_at: string
          description: string
          first_seen: string | null
          frequency: string
          id: string
          last_seen: string | null
          merchant: string | null
          occurrences: number
          signature: string
          updated_at: string
          user_id: string
          workspace_id: string | null
        }
        ComputedFields: never
        Insert: {
          average_amount?: number
          category_id?: string | null
          confidence?: string
          created_at?: string
          description?: string
          first_seen?: string | null
          frequency?: string
          id?: string
          last_seen?: string | null
          merchant?: string | null
          occurrences?: number
          signature: string
          updated_at?: string
          user_id: string
          workspace_id?: string | null
        }
        Update: {
          average_amount?: number
          category_id?: string | null
          confidence?: string
          created_at?: string
          description?: string
          first_seen?: string | null
          frequency?: string
          id?: string
          last_seen?: string | null
          merchant?: string | null
          occurrences?: number
          signature?: string
          updated_at?: string
          user_id?: string
          workspace_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "financial_recurring_transactions_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "financial_categories"
            referencedColumns: ["id"]
          },
        ]
      }
      financial_snapshots: {
        Row: {
          account_id: string
          balance: number
          created_at: string
          id: string
          snapshot_date: string
          user_id: string
          yield_accrued: number
        }
        ComputedFields: never
        Insert: {
          account_id: string
          balance: number
          created_at?: string
          id?: string
          snapshot_date: string
          user_id: string
          yield_accrued?: number
        }
        Update: {
          account_id?: string
          balance?: number
          created_at?: string
          id?: string
          snapshot_date?: string
          user_id?: string
          yield_accrued?: number
        }
        Relationships: [
          {
            foreignKeyName: "financial_snapshots_account_id_fkey"
            columns: ["account_id"]
            isOneToOne: false
            referencedRelation: "financial_accounts"
            referencedColumns: ["id"]
          },
        ]
      }
      financial_sync_events: {
        Row: {
          attempts: number
          connection_id: string | null
          created_at: string
          error: string | null
          event_id: string
          event_type: string
          id: string
          payload: NonNullable<Json>
          processed_at: string | null
          provider: string
          result: NonNullable<Json>
          status: string
          updated_at: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          attempts?: number
          connection_id?: string | null
          created_at?: string
          error?: string | null
          event_id: string
          event_type: string
          id?: string
          payload?: NonNullable<Json>
          processed_at?: string | null
          provider?: string
          result?: NonNullable<Json>
          status?: string
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          attempts?: number
          connection_id?: string | null
          created_at?: string
          error?: string | null
          event_id?: string
          event_type?: string
          id?: string
          payload?: NonNullable<Json>
          processed_at?: string | null
          provider?: string
          result?: NonNullable<Json>
          status?: string
          updated_at?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "financial_sync_events_connection_id_fkey"
            columns: ["connection_id"]
            isOneToOne: false
            referencedRelation: "financial_connections"
            referencedColumns: ["id"]
          },
        ]
      }
      financial_transactions: {
        Row: {
          account_id: string | null
          amount: number
          card_id: string | null
          category_id: string | null
          category_source: string
          connection_id: string | null
          created_at: string
          currency: string
          description: string
          direction: string
          external_transaction_id: string | null
          id: string
          kind: string
          merchant: string | null
          metadata: NonNullable<Json>
          notes: string | null
          payment_method: string | null
          provider: string
          recurrence: string | null
          recurring: boolean
          source: string
          status: string
          subcategory_id: string | null
          synced_at: string | null
          transaction_date: string
          transfer_account_id: string | null
          updated_at: string
          user_id: string
          workspace_id: string | null
        }
        ComputedFields: never
        Insert: {
          account_id?: string | null
          amount: number
          card_id?: string | null
          category_id?: string | null
          category_source?: string
          connection_id?: string | null
          created_at?: string
          currency?: string
          description?: string
          direction?: string
          external_transaction_id?: string | null
          id?: string
          kind?: string
          merchant?: string | null
          metadata?: NonNullable<Json>
          notes?: string | null
          payment_method?: string | null
          provider?: string
          recurrence?: string | null
          recurring?: boolean
          source?: string
          status?: string
          subcategory_id?: string | null
          synced_at?: string | null
          transaction_date: string
          transfer_account_id?: string | null
          updated_at?: string
          user_id: string
          workspace_id?: string | null
        }
        Update: {
          account_id?: string | null
          amount?: number
          card_id?: string | null
          category_id?: string | null
          category_source?: string
          connection_id?: string | null
          created_at?: string
          currency?: string
          description?: string
          direction?: string
          external_transaction_id?: string | null
          id?: string
          kind?: string
          merchant?: string | null
          metadata?: NonNullable<Json>
          notes?: string | null
          payment_method?: string | null
          provider?: string
          recurrence?: string | null
          recurring?: boolean
          source?: string
          status?: string
          subcategory_id?: string | null
          synced_at?: string | null
          transaction_date?: string
          transfer_account_id?: string | null
          updated_at?: string
          user_id?: string
          workspace_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "financial_transactions_account_id_fkey"
            columns: ["account_id"]
            isOneToOne: false
            referencedRelation: "financial_accounts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "financial_transactions_card_id_fkey"
            columns: ["card_id"]
            isOneToOne: false
            referencedRelation: "financial_cards"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "financial_transactions_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "financial_categories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "financial_transactions_connection_id_fkey"
            columns: ["connection_id"]
            isOneToOne: false
            referencedRelation: "financial_connections"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "financial_transactions_subcategory_id_fkey"
            columns: ["subcategory_id"]
            isOneToOne: false
            referencedRelation: "financial_categories"
            referencedColumns: ["id"]
          },
        ]
      }
      generated_sites: {
        Row: {
          brand: string | null
          created_at: string
          id: string
          prompt: string
          published_slug: string | null
          spec: NonNullable<Json>
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          brand?: string | null
          created_at?: string
          id?: string
          prompt: string
          published_slug?: string | null
          spec: NonNullable<Json>
          updated_at?: string
          user_id: string
        }
        Update: {
          brand?: string | null
          created_at?: string
          id?: string
          prompt?: string
          published_slug?: string | null
          spec?: NonNullable<Json>
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      jarvis_audit: {
        Row: {
          action: string
          created_at: string
          id: string
          integration_id: string
          outcome: string
          owner_id: string
        }
        ComputedFields: never
        Insert: {
          action: string
          created_at?: string
          id?: string
          integration_id: string
          outcome: string
          owner_id: string
        }
        Update: {
          action?: string
          created_at?: string
          id?: string
          integration_id?: string
          outcome?: string
          owner_id?: string
        }
        Relationships: []
      }
      jarvis_integrations: {
        Row: {
          config: NonNullable<Json>
          id: string
          integration_id: string
          last_error: string | null
          last_test_at: string | null
          last_test_result: string | null
          owner_id: string
          secret_masks: NonNullable<Json>
          secrets_sealed: string | null
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          config?: NonNullable<Json>
          id?: string
          integration_id: string
          last_error?: string | null
          last_test_at?: string | null
          last_test_result?: string | null
          owner_id: string
          secret_masks?: NonNullable<Json>
          secrets_sealed?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          config?: NonNullable<Json>
          id?: string
          integration_id?: string
          last_error?: string | null
          last_test_at?: string | null
          last_test_result?: string | null
          owner_id?: string
          secret_masks?: NonNullable<Json>
          secrets_sealed?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: []
      }
      knowledge_change_log: {
        Row: {
          action: string
          change_reason: string
          created_at: string
          created_by: string | null
          entity: string
          entity_slug: string
          id: string
          payload: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          action: string
          change_reason?: string
          created_at?: string
          created_by?: string | null
          entity: string
          entity_slug: string
          id?: string
          payload?: NonNullable<Json>
        }
        Update: {
          action?: string
          change_reason?: string
          created_at?: string
          created_by?: string | null
          entity?: string
          entity_slug?: string
          id?: string
          payload?: NonNullable<Json>
        }
        Relationships: []
      }
      knowledge_domains: {
        Row: {
          created_at: string
          description: string
          id: string
          name: string
          slug: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description?: string
          id?: string
          name: string
          slug: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          description?: string
          id?: string
          name?: string
          slug?: string
          updated_at?: string
        }
        Relationships: []
      }
      knowledge_relations: {
        Row: {
          from_slug: string
          id: string
          relation: string
          to_slug: string
        }
        ComputedFields: never
        Insert: {
          from_slug: string
          id?: string
          relation?: string
          to_slug: string
        }
        Update: {
          from_slug?: string
          id?: string
          relation?: string
          to_slug?: string
        }
        Relationships: []
      }
      knowledge_sources: {
        Row: {
          capability_slug: string
          id: string
          kind: string
          note: string
          reference: string
        }
        ComputedFields: never
        Insert: {
          capability_slug?: string
          id?: string
          kind?: string
          note?: string
          reference: string
        }
        Update: {
          capability_slug?: string
          id?: string
          kind?: string
          note?: string
          reference?: string
        }
        Relationships: []
      }
      knowledge_tags: {
        Row: {
          capability_id: string | null
          capability_slug: string
          id: string
          tag: string
        }
        ComputedFields: never
        Insert: {
          capability_id?: string | null
          capability_slug: string
          id?: string
          tag: string
        }
        Update: {
          capability_id?: string | null
          capability_slug?: string
          id?: string
          tag?: string
        }
        Relationships: [
          {
            foreignKeyName: "knowledge_tags_capability_id_fkey"
            columns: ["capability_id"]
            isOneToOne: false
            referencedRelation: "capabilities"
            referencedColumns: ["id"]
          },
        ]
      }
      landing_leads: {
        Row: {
          company: string | null
          created_at: string
          email: string
          id: string
          message: string | null
          name: string
          source: string | null
          user_agent: string | null
          whatsapp: string | null
        }
        ComputedFields: never
        Insert: {
          company?: string | null
          created_at?: string
          email: string
          id?: string
          message?: string | null
          name: string
          source?: string | null
          user_agent?: string | null
          whatsapp?: string | null
        }
        Update: {
          company?: string | null
          created_at?: string
          email?: string
          id?: string
          message?: string | null
          name?: string
          source?: string | null
          user_agent?: string | null
          whatsapp?: string | null
        }
        Relationships: []
      }
      mail_campaign_recipients: {
        Row: {
          attempts: number
          campaign_id: string
          created_at: string
          delivered_at: string | null
          email: string
          error_message: string | null
          failed_at: string | null
          id: string
          provider_message_id: string | null
          sent_at: string | null
          status: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          attempts?: number
          campaign_id: string
          created_at?: string
          delivered_at?: string | null
          email: string
          error_message?: string | null
          failed_at?: string | null
          id?: string
          provider_message_id?: string | null
          sent_at?: string | null
          status?: string
          user_id?: string | null
        }
        Update: {
          attempts?: number
          campaign_id?: string
          created_at?: string
          delivered_at?: string | null
          email?: string
          error_message?: string | null
          failed_at?: string | null
          id?: string
          provider_message_id?: string | null
          sent_at?: string | null
          status?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "mail_campaign_recipients_campaign_id_fkey"
            columns: ["campaign_id"]
            isOneToOne: false
            referencedRelation: "mail_campaigns"
            referencedColumns: ["id"]
          },
        ]
      }
      mail_campaigns: {
        Row: {
          audience_type: string
          audience_user_id: string | null
          content: string
          created_at: string
          created_by: string | null
          delivered_count: number
          event_id: string | null
          failed_count: number
          id: string
          locked_until: string | null
          recipient_count: number
          scheduled_at: string | null
          sent_at: string | null
          sent_count: number
          status: string
          subject: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          audience_type?: string
          audience_user_id?: string | null
          content?: string
          created_at?: string
          created_by?: string | null
          delivered_count?: number
          event_id?: string | null
          failed_count?: number
          id?: string
          locked_until?: string | null
          recipient_count?: number
          scheduled_at?: string | null
          sent_at?: string | null
          sent_count?: number
          status?: string
          subject: string
          updated_at?: string
        }
        Update: {
          audience_type?: string
          audience_user_id?: string | null
          content?: string
          created_at?: string
          created_by?: string | null
          delivered_count?: number
          event_id?: string | null
          failed_count?: number
          id?: string
          locked_until?: string | null
          recipient_count?: number
          scheduled_at?: string | null
          sent_at?: string | null
          sent_count?: number
          status?: string
          subject?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "mail_campaigns_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "mail_events"
            referencedColumns: ["id"]
          },
        ]
      }
      mail_drafts: {
        Row: {
          audience_type: string | null
          audience_user_id: string | null
          content: string
          created_at: string
          created_by: string | null
          event_id: string | null
          id: string
          recipient: string | null
          subject: string
          thread_id: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          audience_type?: string | null
          audience_user_id?: string | null
          content?: string
          created_at?: string
          created_by?: string | null
          event_id?: string | null
          id?: string
          recipient?: string | null
          subject?: string
          thread_id?: string | null
          updated_at?: string
        }
        Update: {
          audience_type?: string | null
          audience_user_id?: string | null
          content?: string
          created_at?: string
          created_by?: string | null
          event_id?: string | null
          id?: string
          recipient?: string | null
          subject?: string
          thread_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "mail_drafts_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "mail_events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "mail_drafts_thread_id_fkey"
            columns: ["thread_id"]
            isOneToOne: false
            referencedRelation: "mail_threads"
            referencedColumns: ["id"]
          },
        ]
      }
      mail_events: {
        Row: {
          category: string
          created_at: string
          created_by: string | null
          description: string | null
          id: string
          is_active: boolean
          name: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          category?: string
          created_at?: string
          created_by?: string | null
          description?: string | null
          id?: string
          is_active?: boolean
          name: string
          updated_at?: string
        }
        Update: {
          category?: string
          created_at?: string
          created_by?: string | null
          description?: string | null
          id?: string
          is_active?: boolean
          name?: string
          updated_at?: string
        }
        Relationships: []
      }
      mail_messages: {
        Row: {
          content_html: string | null
          content_text: string | null
          created_at: string
          direction: string
          id: string
          in_reply_to: string | null
          is_archived: boolean
          is_read: boolean
          is_starred: boolean
          labels: string[]
          message_id: string | null
          provider_message_id: string | null
          received_at: string | null
          recipient_email: string
          refs: string | null
          sender_email: string
          sender_name: string | null
          sent_at: string | null
          status: string
          subject: string
          thread_id: string | null
        }
        ComputedFields: never
        Insert: {
          content_html?: string | null
          content_text?: string | null
          created_at?: string
          direction: string
          id?: string
          in_reply_to?: string | null
          is_archived?: boolean
          is_read?: boolean
          is_starred?: boolean
          labels?: string[]
          message_id?: string | null
          provider_message_id?: string | null
          received_at?: string | null
          recipient_email: string
          refs?: string | null
          sender_email: string
          sender_name?: string | null
          sent_at?: string | null
          status?: string
          subject?: string
          thread_id?: string | null
        }
        Update: {
          content_html?: string | null
          content_text?: string | null
          created_at?: string
          direction?: string
          id?: string
          in_reply_to?: string | null
          is_archived?: boolean
          is_read?: boolean
          is_starred?: boolean
          labels?: string[]
          message_id?: string | null
          provider_message_id?: string | null
          received_at?: string | null
          recipient_email?: string
          refs?: string | null
          sender_email?: string
          sender_name?: string | null
          sent_at?: string | null
          status?: string
          subject?: string
          thread_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "mail_messages_thread_id_fkey"
            columns: ["thread_id"]
            isOneToOne: false
            referencedRelation: "mail_threads"
            referencedColumns: ["id"]
          },
        ]
      }
      mail_templates: {
        Row: {
          category: string | null
          content: string
          created_at: string
          created_by: string | null
          id: string
          name: string
          subject: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          category?: string | null
          content?: string
          created_at?: string
          created_by?: string | null
          id?: string
          name: string
          subject?: string
          updated_at?: string
        }
        Update: {
          category?: string | null
          content?: string
          created_at?: string
          created_by?: string | null
          id?: string
          name?: string
          subject?: string
          updated_at?: string
        }
        Relationships: []
      }
      mail_threads: {
        Row: {
          created_at: string
          id: string
          last_message_at: string
          participants: string[]
          status: string
          subject: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          last_message_at?: string
          participants?: string[]
          status?: string
          subject?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          last_message_at?: string
          participants?: string[]
          status?: string
          subject?: string
          updated_at?: string
        }
        Relationships: []
      }
      modules: {
        Row: {
          created_at: string
          description: string | null
          duration: string | null
          id: string
          number: number
          position: number
          published: boolean
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description?: string | null
          duration?: string | null
          id?: string
          number: number
          position?: number
          published?: boolean
          title: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          description?: string | null
          duration?: string | null
          id?: string
          number?: number
          position?: number
          published?: boolean
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      nexora_admin_actions: {
        Row: {
          action: string
          admin_id: string
          bonus_after: number | null
          bonus_delta: number
          created_at: string
          daily_after: number | null
          daily_delta: number
          id: string
          note: string | null
          reason: string | null
          target_user_id: string
        }
        ComputedFields: never
        Insert: {
          action: string
          admin_id: string
          bonus_after?: number | null
          bonus_delta?: number
          created_at?: string
          daily_after?: number | null
          daily_delta?: number
          id?: string
          note?: string | null
          reason?: string | null
          target_user_id: string
        }
        Update: {
          action?: string
          admin_id?: string
          bonus_after?: number | null
          bonus_delta?: number
          created_at?: string
          daily_after?: number | null
          daily_delta?: number
          id?: string
          note?: string | null
          reason?: string | null
          target_user_id?: string
        }
        Relationships: []
      }
      nexora_ai_cost_tracking: {
        Row: {
          brain: string | null
          created_at: string
          estimated_cost: number
          flow: string
          id: string
          meta: NonNullable<Json>
          model: string
          quality_score: number | null
          tokens_input: number
          tokens_output: number
        }
        ComputedFields: never
        Insert: {
          brain?: string | null
          created_at?: string
          estimated_cost?: number
          flow: string
          id?: string
          meta?: NonNullable<Json>
          model: string
          quality_score?: number | null
          tokens_input?: number
          tokens_output?: number
        }
        Update: {
          brain?: string | null
          created_at?: string
          estimated_cost?: number
          flow?: string
          id?: string
          meta?: NonNullable<Json>
          model?: string
          quality_score?: number | null
          tokens_input?: number
          tokens_output?: number
        }
        Relationships: []
      }
      nexora_ai_decisions: {
        Row: {
          complexity: string | null
          created_at: string
          decision: string
          flow: string
          id: string
          meta: NonNullable<Json>
          model_selected: string | null
          profile_selected: string | null
          reason: string | null
        }
        ComputedFields: never
        Insert: {
          complexity?: string | null
          created_at?: string
          decision: string
          flow: string
          id?: string
          meta?: NonNullable<Json>
          model_selected?: string | null
          profile_selected?: string | null
          reason?: string | null
        }
        Update: {
          complexity?: string | null
          created_at?: string
          decision?: string
          flow?: string
          id?: string
          meta?: NonNullable<Json>
          model_selected?: string | null
          profile_selected?: string | null
          reason?: string | null
        }
        Relationships: []
      }
      nexora_brain_ai_toggles: {
        Row: {
          enabled: boolean
          notes: string | null
          provider: string
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          enabled?: boolean
          notes?: string | null
          provider: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          enabled?: boolean
          notes?: string | null
          provider?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
      nexora_brain_architecture_proposals: {
        Row: {
          council_score: number
          created_at: string
          estimated_impact: number
          gap_signal: NonNullable<Json>
          id: string
          proposal_type: string
          rationale: string | null
          status: string
          target: string
          test_outcome: Json | null
          updated_at: string
          votes: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          council_score?: number
          created_at?: string
          estimated_impact?: number
          gap_signal?: NonNullable<Json>
          id?: string
          proposal_type: string
          rationale?: string | null
          status?: string
          target: string
          test_outcome?: Json | null
          updated_at?: string
          votes?: NonNullable<Json>
        }
        Update: {
          council_score?: number
          created_at?: string
          estimated_impact?: number
          gap_signal?: NonNullable<Json>
          id?: string
          proposal_type?: string
          rationale?: string | null
          status?: string
          target?: string
          test_outcome?: Json | null
          updated_at?: string
          votes?: NonNullable<Json>
        }
        Relationships: []
      }
      nexora_brain_assemblies: {
        Row: {
          brain_id: string
          chain_id: string | null
          components: NonNullable<Json>
          created_at: string
          id: string
          native_ratio: number
          output: NonNullable<Json>
          reuse_ratio: number
        }
        ComputedFields: never
        Insert: {
          brain_id: string
          chain_id?: string | null
          components?: NonNullable<Json>
          created_at?: string
          id?: string
          native_ratio?: number
          output?: NonNullable<Json>
          reuse_ratio?: number
        }
        Update: {
          brain_id?: string
          chain_id?: string | null
          components?: NonNullable<Json>
          created_at?: string
          id?: string
          native_ratio?: number
          output?: NonNullable<Json>
          reuse_ratio?: number
        }
        Relationships: [
          {
            foreignKeyName: "nexora_brain_assemblies_chain_id_fkey"
            columns: ["chain_id"]
            isOneToOne: false
            referencedRelation: "nexora_brain_reasoning_chains"
            referencedColumns: ["id"]
          },
        ]
      }
      nexora_brain_autonomy: {
        Row: {
          autonomy_score: number
          brain_name: string
          candidates_promoted: number
          collaboration: number
          creativity: number
          discovery: number
          freedom_level: string
          hypotheses_approved: number
          hypotheses_created: number
          hypotheses_rejected: number
          id: string
          independence: number
          learning: number
          precision: number
          reuse: number
          specialization: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          autonomy_score?: number
          brain_name: string
          candidates_promoted?: number
          collaboration?: number
          creativity?: number
          discovery?: number
          freedom_level?: string
          hypotheses_approved?: number
          hypotheses_created?: number
          hypotheses_rejected?: number
          id?: string
          independence?: number
          learning?: number
          precision?: number
          reuse?: number
          specialization?: number
          updated_at?: string
        }
        Update: {
          autonomy_score?: number
          brain_name?: string
          candidates_promoted?: number
          collaboration?: number
          creativity?: number
          discovery?: number
          freedom_level?: string
          hypotheses_approved?: number
          hypotheses_created?: number
          hypotheses_rejected?: number
          id?: string
          independence?: number
          learning?: number
          precision?: number
          reuse?: number
          specialization?: number
          updated_at?: string
        }
        Relationships: []
      }
      nexora_brain_blueprints: {
        Row: {
          bootstrap_knowledge: NonNullable<Json>
          candidate_id: string | null
          capabilities: NonNullable<Json>
          created_at: string
          id: string
          limits: NonNullable<Json>
          memory_spec: NonNullable<Json>
          metrics_spec: NonNullable<Json>
          pipeline: NonNullable<Json>
          proposed_brain_id: string
          responsibilities: NonNullable<Json>
          status: string
          strategies: NonNullable<Json>
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          bootstrap_knowledge?: NonNullable<Json>
          candidate_id?: string | null
          capabilities?: NonNullable<Json>
          created_at?: string
          id?: string
          limits?: NonNullable<Json>
          memory_spec?: NonNullable<Json>
          metrics_spec?: NonNullable<Json>
          pipeline?: NonNullable<Json>
          proposed_brain_id: string
          responsibilities?: NonNullable<Json>
          status?: string
          strategies?: NonNullable<Json>
          updated_at?: string
        }
        Update: {
          bootstrap_knowledge?: NonNullable<Json>
          candidate_id?: string | null
          capabilities?: NonNullable<Json>
          created_at?: string
          id?: string
          limits?: NonNullable<Json>
          memory_spec?: NonNullable<Json>
          metrics_spec?: NonNullable<Json>
          pipeline?: NonNullable<Json>
          proposed_brain_id?: string
          responsibilities?: NonNullable<Json>
          status?: string
          strategies?: NonNullable<Json>
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "nexora_brain_blueprints_candidate_id_fkey"
            columns: ["candidate_id"]
            isOneToOne: false
            referencedRelation: "nexora_brain_domain_candidates"
            referencedColumns: ["id"]
          },
        ]
      }
      nexora_brain_capabilities: {
        Row: {
          active: boolean
          brain_name: string
          capability: string
          confidence: number
          created_at: string
          experience: number
          freedom_level: string
          id: string
          independence: number
          metadata: NonNullable<Json>
          quality: number
          specialization: number
          success_rate: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          brain_name: string
          capability: string
          confidence?: number
          created_at?: string
          experience?: number
          freedom_level?: string
          id?: string
          independence?: number
          metadata?: NonNullable<Json>
          quality?: number
          specialization?: number
          success_rate?: number
          updated_at?: string
        }
        Update: {
          active?: boolean
          brain_name?: string
          capability?: string
          confidence?: number
          created_at?: string
          experience?: number
          freedom_level?: string
          id?: string
          independence?: number
          metadata?: NonNullable<Json>
          quality?: number
          specialization?: number
          success_rate?: number
          updated_at?: string
        }
        Relationships: []
      }
      nexora_brain_cognitive_state: {
        Row: {
          attention: NonNullable<Json>
          brain: string
          confidence: number
          created_at: string
          decision: NonNullable<Json>
          duration_ms: number
          execution_ref: string | null
          fallback_used: boolean
          flow: string | null
          goals: NonNullable<Json>
          id: string
          perception: NonNullable<Json>
          plan: NonNullable<Json>
          reasoning: NonNullable<Json>
          verification: NonNullable<Json>
          working_memory: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          attention?: NonNullable<Json>
          brain: string
          confidence?: number
          created_at?: string
          decision?: NonNullable<Json>
          duration_ms?: number
          execution_ref?: string | null
          fallback_used?: boolean
          flow?: string | null
          goals?: NonNullable<Json>
          id?: string
          perception?: NonNullable<Json>
          plan?: NonNullable<Json>
          reasoning?: NonNullable<Json>
          verification?: NonNullable<Json>
          working_memory?: NonNullable<Json>
        }
        Update: {
          attention?: NonNullable<Json>
          brain?: string
          confidence?: number
          created_at?: string
          decision?: NonNullable<Json>
          duration_ms?: number
          execution_ref?: string | null
          fallback_used?: boolean
          flow?: string | null
          goals?: NonNullable<Json>
          id?: string
          perception?: NonNullable<Json>
          plan?: NonNullable<Json>
          reasoning?: NonNullable<Json>
          verification?: NonNullable<Json>
          working_memory?: NonNullable<Json>
        }
        Relationships: []
      }
      nexora_brain_component_relations: {
        Row: {
          created_at: string
          id: string
          metadata: NonNullable<Json>
          observations: number
          relation: string
          source_component_id: string
          target_component_id: string
          updated_at: string
          weight: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          metadata?: NonNullable<Json>
          observations?: number
          relation: string
          source_component_id: string
          target_component_id: string
          updated_at?: string
          weight?: number
        }
        Update: {
          created_at?: string
          id?: string
          metadata?: NonNullable<Json>
          observations?: number
          relation?: string
          source_component_id?: string
          target_component_id?: string
          updated_at?: string
          weight?: number
        }
        Relationships: [
          {
            foreignKeyName: "nexora_brain_component_relations_source_component_id_fkey"
            columns: ["source_component_id"]
            isOneToOne: false
            referencedRelation: "nexora_brain_components"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "nexora_brain_component_relations_target_component_id_fkey"
            columns: ["target_component_id"]
            isOneToOne: false
            referencedRelation: "nexora_brain_components"
            referencedColumns: ["id"]
          },
        ]
      }
      nexora_brain_component_versions: {
        Row: {
          body: string
          changelog: string | null
          component_id: string
          created_at: string
          id: string
          metadata: NonNullable<Json>
          quality: number
          version: number
        }
        ComputedFields: never
        Insert: {
          body: string
          changelog?: string | null
          component_id: string
          created_at?: string
          id?: string
          metadata?: NonNullable<Json>
          quality?: number
          version: number
        }
        Update: {
          body?: string
          changelog?: string | null
          component_id?: string
          created_at?: string
          id?: string
          metadata?: NonNullable<Json>
          quality?: number
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "nexora_brain_component_versions_component_id_fkey"
            columns: ["component_id"]
            isOneToOne: false
            referencedRelation: "nexora_brain_components"
            referencedColumns: ["id"]
          },
        ]
      }
      nexora_brain_components: {
        Row: {
          active: boolean
          body: string
          brain_name: string
          category: string
          confidence: number
          created_at: string
          dependencies: string[]
          description: string | null
          failure_count: number
          id: string
          inputs: NonNullable<Json>
          keywords: string[]
          last_used_at: string | null
          metadata: NonNullable<Json>
          name: string
          outputs: NonNullable<Json>
          quality: number
          score: number
          signature: string | null
          subcategory: string | null
          success_count: number
          updated_at: string
          usage_count: number
          version: number
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          body: string
          brain_name: string
          category: string
          confidence?: number
          created_at?: string
          dependencies?: string[]
          description?: string | null
          failure_count?: number
          id?: string
          inputs?: NonNullable<Json>
          keywords?: string[]
          last_used_at?: string | null
          metadata?: NonNullable<Json>
          name: string
          outputs?: NonNullable<Json>
          quality?: number
          score?: number
          signature?: string | null
          subcategory?: string | null
          success_count?: number
          updated_at?: string
          usage_count?: number
          version?: number
        }
        Update: {
          active?: boolean
          body?: string
          brain_name?: string
          category?: string
          confidence?: number
          created_at?: string
          dependencies?: string[]
          description?: string | null
          failure_count?: number
          id?: string
          inputs?: NonNullable<Json>
          keywords?: string[]
          last_used_at?: string | null
          metadata?: NonNullable<Json>
          name?: string
          outputs?: NonNullable<Json>
          quality?: number
          score?: number
          signature?: string | null
          subcategory?: string | null
          success_count?: number
          updated_at?: string
          usage_count?: number
          version?: number
        }
        Relationships: []
      }
      nexora_brain_concept_relations: {
        Row: {
          brain: string
          created_at: string
          evidence: NonNullable<Json>
          from_concept: string
          id: string
          relation: string
          to_concept: string
          weight: number
        }
        ComputedFields: never
        Insert: {
          brain: string
          created_at?: string
          evidence?: NonNullable<Json>
          from_concept: string
          id?: string
          relation: string
          to_concept: string
          weight?: number
        }
        Update: {
          brain?: string
          created_at?: string
          evidence?: NonNullable<Json>
          from_concept?: string
          id?: string
          relation?: string
          to_concept?: string
          weight?: number
        }
        Relationships: [
          {
            foreignKeyName: "nexora_brain_concept_relations_from_concept_fkey"
            columns: ["from_concept"]
            isOneToOne: false
            referencedRelation: "nexora_brain_concepts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "nexora_brain_concept_relations_to_concept_fkey"
            columns: ["to_concept"]
            isOneToOne: false
            referencedRelation: "nexora_brain_concepts"
            referencedColumns: ["id"]
          },
        ]
      }
      nexora_brain_concepts: {
        Row: {
          brain: string
          confidence: number
          counter_examples: NonNullable<Json>
          created_at: string
          description: string | null
          domain: string
          examples: NonNullable<Json>
          experience: NonNullable<Json>
          id: string
          importance: number
          keywords: NonNullable<Json>
          name: string
          quality: number
          status: string
          updated_at: string
          usage_count: number
          version: number
        }
        ComputedFields: never
        Insert: {
          brain: string
          confidence?: number
          counter_examples?: NonNullable<Json>
          created_at?: string
          description?: string | null
          domain?: string
          examples?: NonNullable<Json>
          experience?: NonNullable<Json>
          id?: string
          importance?: number
          keywords?: NonNullable<Json>
          name: string
          quality?: number
          status?: string
          updated_at?: string
          usage_count?: number
          version?: number
        }
        Update: {
          brain?: string
          confidence?: number
          counter_examples?: NonNullable<Json>
          created_at?: string
          description?: string | null
          domain?: string
          examples?: NonNullable<Json>
          experience?: NonNullable<Json>
          id?: string
          importance?: number
          keywords?: NonNullable<Json>
          name?: string
          quality?: number
          status?: string
          updated_at?: string
          usage_count?: number
          version?: number
        }
        Relationships: []
      }
      nexora_brain_confidence: {
        Row: {
          avg_quality: number
          brain_name: string
          confidence_score: number
          created_at: string
          failure_count: number
          last_used_at: string | null
          meta: NonNullable<Json>
          specialty: string | null
          success_count: number
          updated_at: string
          usage_count: number
        }
        ComputedFields: never
        Insert: {
          avg_quality?: number
          brain_name: string
          confidence_score?: number
          created_at?: string
          failure_count?: number
          last_used_at?: string | null
          meta?: NonNullable<Json>
          specialty?: string | null
          success_count?: number
          updated_at?: string
          usage_count?: number
        }
        Update: {
          avg_quality?: number
          brain_name?: string
          confidence_score?: number
          created_at?: string
          failure_count?: number
          last_used_at?: string | null
          meta?: NonNullable<Json>
          specialty?: string | null
          success_count?: number
          updated_at?: string
          usage_count?: number
        }
        Relationships: []
      }
      nexora_brain_conflicts: {
        Row: {
          created_at: string
          id: string
          justification: string | null
          participants: NonNullable<Json>
          positions: NonNullable<Json>
          score: number
          status: string
          topic: string
          winner: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          justification?: string | null
          participants?: NonNullable<Json>
          positions?: NonNullable<Json>
          score?: number
          status?: string
          topic: string
          winner?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          justification?: string | null
          participants?: NonNullable<Json>
          positions?: NonNullable<Json>
          score?: number
          status?: string
          topic?: string
          winner?: string | null
        }
        Relationships: []
      }
      nexora_brain_contributions: {
        Row: {
          avg_latency_ms: number
          avg_quality: number
          best_quality: number
          brain: string
          created_at: string
          id: string
          last_quality: number
          runs: number
          scenario_key: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          avg_latency_ms?: number
          avg_quality?: number
          best_quality?: number
          brain: string
          created_at?: string
          id?: string
          last_quality?: number
          runs?: number
          scenario_key: string
          updated_at?: string
        }
        Update: {
          avg_latency_ms?: number
          avg_quality?: number
          best_quality?: number
          brain?: string
          created_at?: string
          id?: string
          last_quality?: number
          runs?: number
          scenario_key?: string
          updated_at?: string
        }
        Relationships: []
      }
      nexora_brain_cross_learning: {
        Row: {
          created_at: string
          credits: NonNullable<Json>
          id: string
          knowledge_id: string | null
          knowledge_type: string
          source_brain: string
          status: string
          target_brain: string
          transfer_score: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          credits?: NonNullable<Json>
          id?: string
          knowledge_id?: string | null
          knowledge_type: string
          source_brain: string
          status?: string
          target_brain: string
          transfer_score?: number
        }
        Update: {
          created_at?: string
          credits?: NonNullable<Json>
          id?: string
          knowledge_id?: string | null
          knowledge_type?: string
          source_brain?: string
          status?: string
          target_brain?: string
          transfer_score?: number
        }
        Relationships: []
      }
      nexora_brain_debates: {
        Row: {
          arguments: NonNullable<Json>
          consensus: Json | null
          counter_arguments: NonNullable<Json>
          created_at: string
          id: string
          plan_id: string | null
          quality: number | null
          topic: string
          winner_brain: string | null
        }
        ComputedFields: never
        Insert: {
          arguments?: NonNullable<Json>
          consensus?: Json | null
          counter_arguments?: NonNullable<Json>
          created_at?: string
          id?: string
          plan_id?: string | null
          quality?: number | null
          topic: string
          winner_brain?: string | null
        }
        Update: {
          arguments?: NonNullable<Json>
          consensus?: Json | null
          counter_arguments?: NonNullable<Json>
          created_at?: string
          id?: string
          plan_id?: string | null
          quality?: number | null
          topic?: string
          winner_brain?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "nexora_brain_debates_plan_id_fkey"
            columns: ["plan_id"]
            isOneToOne: false
            referencedRelation: "nexora_brain_plans"
            referencedColumns: ["id"]
          },
        ]
      }
      nexora_brain_decision_patterns: {
        Row: {
          alternatives: NonNullable<Json>
          benefits: NonNullable<Json>
          brain: string
          context: string | null
          created_at: string
          decision: string
          id: string
          outcome: string | null
          quality: number
          reason: string | null
          risks: NonNullable<Json>
          usage_count: number
          version: number
        }
        ComputedFields: never
        Insert: {
          alternatives?: NonNullable<Json>
          benefits?: NonNullable<Json>
          brain: string
          context?: string | null
          created_at?: string
          decision: string
          id?: string
          outcome?: string | null
          quality?: number
          reason?: string | null
          risks?: NonNullable<Json>
          usage_count?: number
          version?: number
        }
        Update: {
          alternatives?: NonNullable<Json>
          benefits?: NonNullable<Json>
          brain?: string
          context?: string | null
          created_at?: string
          decision?: string
          id?: string
          outcome?: string | null
          quality?: number
          reason?: string | null
          risks?: NonNullable<Json>
          usage_count?: number
          version?: number
        }
        Relationships: []
      }
      nexora_brain_decisions: {
        Row: {
          alternatives: NonNullable<Json>
          brain: string
          choice: string
          confidence: number
          created_at: string
          execution_ref: string | null
          id: string
          impact: number
          reason: string | null
          risks: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          alternatives?: NonNullable<Json>
          brain: string
          choice: string
          confidence?: number
          created_at?: string
          execution_ref?: string | null
          id?: string
          impact?: number
          reason?: string | null
          risks?: NonNullable<Json>
        }
        Update: {
          alternatives?: NonNullable<Json>
          brain?: string
          choice?: string
          confidence?: number
          created_at?: string
          execution_ref?: string | null
          id?: string
          impact?: number
          reason?: string | null
          risks?: NonNullable<Json>
        }
        Relationships: []
      }
      nexora_brain_discoveries: {
        Row: {
          brain_name: string
          co_occurrence: number
          confidence: number
          content: NonNullable<Json>
          created_at: string
          discovery_type: string
          id: string
          signature: string
          status: string
        }
        ComputedFields: never
        Insert: {
          brain_name: string
          co_occurrence?: number
          confidence?: number
          content?: NonNullable<Json>
          created_at?: string
          discovery_type: string
          id?: string
          signature: string
          status?: string
        }
        Update: {
          brain_name?: string
          co_occurrence?: number
          confidence?: number
          content?: NonNullable<Json>
          created_at?: string
          discovery_type?: string
          id?: string
          signature?: string
          status?: string
        }
        Relationships: []
      }
      nexora_brain_domain_candidates: {
        Row: {
          created_at: string
          domain: string
          frequency: number
          id: string
          novelty_score: number
          overload_source: string | null
          recurrence_score: number
          signals: NonNullable<Json>
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          domain: string
          frequency?: number
          id?: string
          novelty_score?: number
          overload_source?: string | null
          recurrence_score?: number
          signals?: NonNullable<Json>
          status?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          domain?: string
          frequency?: number
          id?: string
          novelty_score?: number
          overload_source?: string | null
          recurrence_score?: number
          signals?: NonNullable<Json>
          status?: string
          updated_at?: string
        }
        Relationships: []
      }
      nexora_brain_evolution: {
        Row: {
          age_days: number
          born_at: string
          brain_name: string
          contribution: number
          creativity: number
          experience: number
          independence: number
          level: number
          precision_score: number
          reliability: number
          reputation: number
          specialization: number
          speed: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          age_days?: number
          born_at?: string
          brain_name: string
          contribution?: number
          creativity?: number
          experience?: number
          independence?: number
          level?: number
          precision_score?: number
          reliability?: number
          reputation?: number
          specialization?: number
          speed?: number
          updated_at?: string
        }
        Update: {
          age_days?: number
          born_at?: string
          brain_name?: string
          contribution?: number
          creativity?: number
          experience?: number
          independence?: number
          level?: number
          precision_score?: number
          reliability?: number
          reputation?: number
          specialization?: number
          speed?: number
          updated_at?: string
        }
        Relationships: []
      }
      nexora_brain_evolution_candidates: {
        Row: {
          brain: string
          confidence_score: number
          created_at: string
          current_version: number | null
          expected_improvement: number
          flow: string
          id: string
          proposed_config: NonNullable<Json>
          proposed_version: number | null
          reason: string
          simulation_result: NonNullable<Json>
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          brain: string
          confidence_score?: number
          created_at?: string
          current_version?: number | null
          expected_improvement?: number
          flow: string
          id?: string
          proposed_config?: NonNullable<Json>
          proposed_version?: number | null
          reason: string
          simulation_result?: NonNullable<Json>
          status?: string
          updated_at?: string
        }
        Update: {
          brain?: string
          confidence_score?: number
          created_at?: string
          current_version?: number | null
          expected_improvement?: number
          flow?: string
          id?: string
          proposed_config?: NonNullable<Json>
          proposed_version?: number | null
          reason?: string
          simulation_result?: NonNullable<Json>
          status?: string
          updated_at?: string
        }
        Relationships: []
      }
      nexora_brain_evolution_hypotheses: {
        Row: {
          confidence: number
          created_at: string
          hypothesis: string
          id: string
          impact: number
          meta: NonNullable<Json>
          positives: number
          quality_after: number
          quality_before: number
          scenario_key: string
          status: string
          target: string
          tests: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          confidence?: number
          created_at?: string
          hypothesis: string
          id?: string
          impact?: number
          meta?: NonNullable<Json>
          positives?: number
          quality_after?: number
          quality_before?: number
          scenario_key: string
          status?: string
          target: string
          tests?: number
          updated_at?: string
        }
        Update: {
          confidence?: number
          created_at?: string
          hypothesis?: string
          id?: string
          impact?: number
          meta?: NonNullable<Json>
          positives?: number
          quality_after?: number
          quality_before?: number
          scenario_key?: string
          status?: string
          target?: string
          tests?: number
          updated_at?: string
        }
        Relationships: []
      }
      nexora_brain_execution_memory: {
        Row: {
          alternatives: NonNullable<Json>
          brain_id: string
          brain_name: string | null
          confidence: number
          created_at: string
          decisions: NonNullable<Json>
          duration_ms: number | null
          errors: NonNullable<Json>
          id: string
          improvements: NonNullable<Json>
          quality: number
          task_ref: string | null
          used_gateway: boolean
        }
        ComputedFields: never
        Insert: {
          alternatives?: NonNullable<Json>
          brain_id: string
          brain_name?: never
          confidence?: number
          created_at?: string
          decisions?: NonNullable<Json>
          duration_ms?: number | null
          errors?: NonNullable<Json>
          id?: string
          improvements?: NonNullable<Json>
          quality?: number
          task_ref?: string | null
          used_gateway?: boolean
        }
        Update: {
          alternatives?: NonNullable<Json>
          brain_id?: string
          brain_name?: never
          confidence?: number
          created_at?: string
          decisions?: NonNullable<Json>
          duration_ms?: number | null
          errors?: NonNullable<Json>
          id?: string
          improvements?: NonNullable<Json>
          quality?: number
          task_ref?: string | null
          used_gateway?: boolean
        }
        Relationships: []
      }
      nexora_brain_execution_plans: {
        Row: {
          brain_id: string
          created_at: string
          goal: string | null
          id: string
          status: string
          steps: NonNullable<Json>
          strategies: NonNullable<Json>
          subproblems: NonNullable<Json>
          understanding_id: string | null
          validation_plan: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          brain_id: string
          created_at?: string
          goal?: string | null
          id?: string
          status?: string
          steps?: NonNullable<Json>
          strategies?: NonNullable<Json>
          subproblems?: NonNullable<Json>
          understanding_id?: string | null
          validation_plan?: NonNullable<Json>
        }
        Update: {
          brain_id?: string
          created_at?: string
          goal?: string | null
          id?: string
          status?: string
          steps?: NonNullable<Json>
          strategies?: NonNullable<Json>
          subproblems?: NonNullable<Json>
          understanding_id?: string | null
          validation_plan?: NonNullable<Json>
        }
        Relationships: [
          {
            foreignKeyName: "nexora_brain_execution_plans_understanding_id_fkey"
            columns: ["understanding_id"]
            isOneToOne: false
            referencedRelation: "nexora_brain_task_understanding"
            referencedColumns: ["id"]
          },
        ]
      }
      nexora_brain_freedom_audit: {
        Row: {
          action: string
          approved: boolean
          brain_name: string
          confidence: number | null
          created_at: string
          freedom_level: string
          id: string
          impact: number | null
          metadata: NonNullable<Json>
          reason: string | null
          risk: number | null
          rollback: Json | null
          version: string | null
        }
        ComputedFields: never
        Insert: {
          action: string
          approved?: boolean
          brain_name: string
          confidence?: number | null
          created_at?: string
          freedom_level: string
          id?: string
          impact?: number | null
          metadata?: NonNullable<Json>
          reason?: string | null
          risk?: number | null
          rollback?: Json | null
          version?: string | null
        }
        Update: {
          action?: string
          approved?: boolean
          brain_name?: string
          confidence?: number | null
          created_at?: string
          freedom_level?: string
          id?: string
          impact?: number | null
          metadata?: NonNullable<Json>
          reason?: string | null
          risk?: number | null
          rollback?: Json | null
          version?: string | null
        }
        Relationships: []
      }
      nexora_brain_generalizations: {
        Row: {
          abstraction: string
          brain: string
          confidence: number
          created_at: string
          domain: string | null
          id: string
          quality: number
          sources: NonNullable<Json>
          status: string
          updated_at: string
          version: number
        }
        ComputedFields: never
        Insert: {
          abstraction: string
          brain: string
          confidence?: number
          created_at?: string
          domain?: string | null
          id?: string
          quality?: number
          sources?: NonNullable<Json>
          status?: string
          updated_at?: string
          version?: number
        }
        Update: {
          abstraction?: string
          brain?: string
          confidence?: number
          created_at?: string
          domain?: string | null
          id?: string
          quality?: number
          sources?: NonNullable<Json>
          status?: string
          updated_at?: string
          version?: number
        }
        Relationships: []
      }
      nexora_brain_generation_indicators: {
        Row: {
          autonomy: number
          brain_ref: string
          cognitive_cost: number
          collaboration: number
          id: string
          impact: number
          net_gain: number
          reuse: number
          specialization: number
          success_rate: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          autonomy?: number
          brain_ref: string
          cognitive_cost?: number
          collaboration?: number
          id?: string
          impact?: number
          net_gain?: number
          reuse?: number
          specialization?: number
          success_rate?: number
          updated_at?: string
        }
        Update: {
          autonomy?: number
          brain_ref?: string
          cognitive_cost?: number
          collaboration?: number
          id?: string
          impact?: number
          net_gain?: number
          reuse?: number
          specialization?: number
          success_rate?: number
          updated_at?: string
        }
        Relationships: []
      }
      nexora_brain_goals: {
        Row: {
          brain_name: string
          created_at: string
          current: number
          goal: string
          id: string
          metric: string
          priority: number
          status: string
          target: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          brain_name: string
          created_at?: string
          current?: number
          goal: string
          id?: string
          metric: string
          priority?: number
          status?: string
          target?: number
          updated_at?: string
        }
        Update: {
          brain_name?: string
          created_at?: string
          current?: number
          goal?: string
          id?: string
          metric?: string
          priority?: number
          status?: string
          target?: number
          updated_at?: string
        }
        Relationships: []
      }
      nexora_brain_governance_proposals: {
        Row: {
          baseline_hash: string
          baseline_quality: number
          created_at: string
          decision: string
          delta: number
          id: string
          meta: NonNullable<Json>
          reason: string | null
          scenario_key: string
          updated_at: string
          variant_hash: string
          variant_quality: number
        }
        ComputedFields: never
        Insert: {
          baseline_hash: string
          baseline_quality?: number
          created_at?: string
          decision?: string
          delta?: number
          id?: string
          meta?: NonNullable<Json>
          reason?: string | null
          scenario_key: string
          updated_at?: string
          variant_hash: string
          variant_quality?: number
        }
        Update: {
          baseline_hash?: string
          baseline_quality?: number
          created_at?: string
          decision?: string
          delta?: number
          id?: string
          meta?: NonNullable<Json>
          reason?: string | null
          scenario_key?: string
          updated_at?: string
          variant_hash?: string
          variant_quality?: number
        }
        Relationships: []
      }
      nexora_brain_hierarchical_memory: {
        Row: {
          access_count: number
          brain_name: string
          content: NonNullable<Json>
          created_at: string
          expires_at: string | null
          id: string
          importance: number
          key: string
          tier: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          access_count?: number
          brain_name: string
          content?: NonNullable<Json>
          created_at?: string
          expires_at?: string | null
          id?: string
          importance?: number
          key: string
          tier: string
          updated_at?: string
        }
        Update: {
          access_count?: number
          brain_name?: string
          content?: NonNullable<Json>
          created_at?: string
          expires_at?: string | null
          id?: string
          importance?: number
          key?: string
          tier?: string
          updated_at?: string
        }
        Relationships: []
      }
      nexora_brain_history: {
        Row: {
          actor_id: string | null
          created_at: string
          description: string | null
          event: string
          id: string
          metadata: NonNullable<Json>
          title: string
        }
        ComputedFields: never
        Insert: {
          actor_id?: string | null
          created_at?: string
          description?: string | null
          event: string
          id?: string
          metadata?: NonNullable<Json>
          title: string
        }
        Update: {
          actor_id?: string | null
          created_at?: string
          description?: string | null
          event?: string
          id?: string
          metadata?: NonNullable<Json>
          title?: string
        }
        Relationships: []
      }
      nexora_brain_hypotheses: {
        Row: {
          brain_name: string
          complexity: number
          confidence: number
          cons: NonNullable<Json>
          created_at: string
          evidence: NonNullable<Json>
          id: string
          impact: number
          metadata: NonNullable<Json>
          objective: string
          premises: NonNullable<Json>
          pros: NonNullable<Json>
          reasoning_trace_id: string | null
          simulation: NonNullable<Json>
          status: string
          success_probability: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          brain_name: string
          complexity?: number
          confidence?: number
          cons?: NonNullable<Json>
          created_at?: string
          evidence?: NonNullable<Json>
          id?: string
          impact?: number
          metadata?: NonNullable<Json>
          objective: string
          premises?: NonNullable<Json>
          pros?: NonNullable<Json>
          reasoning_trace_id?: string | null
          simulation?: NonNullable<Json>
          status?: string
          success_probability?: number
          updated_at?: string
        }
        Update: {
          brain_name?: string
          complexity?: number
          confidence?: number
          cons?: NonNullable<Json>
          created_at?: string
          evidence?: NonNullable<Json>
          id?: string
          impact?: number
          metadata?: NonNullable<Json>
          objective?: string
          premises?: NonNullable<Json>
          pros?: NonNullable<Json>
          reasoning_trace_id?: string | null
          simulation?: NonNullable<Json>
          status?: string
          success_probability?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "nexora_brain_hypotheses_reasoning_trace_id_fkey"
            columns: ["reasoning_trace_id"]
            isOneToOne: false
            referencedRelation: "nexora_brain_reasoning_traces"
            referencedColumns: ["id"]
          },
        ]
      }
      nexora_brain_improvement_cycles: {
        Row: {
          brain: string
          created_at: string
          id: string
          improvement: NonNullable<Json>
          learned: NonNullable<Json>
          observation: NonNullable<Json>
          phase: string
          reflection: NonNullable<Json>
          score: number
          simulation: NonNullable<Json>
          status: string
          thought: NonNullable<Json>
          updated_at: string
          validation: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          brain: string
          created_at?: string
          id?: string
          improvement?: NonNullable<Json>
          learned?: NonNullable<Json>
          observation?: NonNullable<Json>
          phase: string
          reflection?: NonNullable<Json>
          score?: number
          simulation?: NonNullable<Json>
          status?: string
          thought?: NonNullable<Json>
          updated_at?: string
          validation?: NonNullable<Json>
        }
        Update: {
          brain?: string
          created_at?: string
          id?: string
          improvement?: NonNullable<Json>
          learned?: NonNullable<Json>
          observation?: NonNullable<Json>
          phase?: string
          reflection?: NonNullable<Json>
          score?: number
          simulation?: NonNullable<Json>
          status?: string
          thought?: NonNullable<Json>
          updated_at?: string
          validation?: NonNullable<Json>
        }
        Relationships: []
      }
      nexora_brain_improvement_iterations: {
        Row: {
          assembly_id: string | null
          brain_id: string
          created_at: string
          critique: NonNullable<Json>
          id: string
          improvement: NonNullable<Json>
          iteration: number
          quality_after: number
          quality_before: number
        }
        ComputedFields: never
        Insert: {
          assembly_id?: string | null
          brain_id: string
          created_at?: string
          critique?: NonNullable<Json>
          id?: string
          improvement?: NonNullable<Json>
          iteration?: number
          quality_after?: number
          quality_before?: number
        }
        Update: {
          assembly_id?: string | null
          brain_id?: string
          created_at?: string
          critique?: NonNullable<Json>
          id?: string
          improvement?: NonNullable<Json>
          iteration?: number
          quality_after?: number
          quality_before?: number
        }
        Relationships: []
      }
      nexora_brain_independence: {
        Row: {
          assembly_coverage: number
          brain_name: string
          component_coverage: number
          fallback_inferences: number
          id: string
          independence_score: number
          native_coverage: number
          native_inferences: number
          pattern_coverage: number
          reuse_rate: number
          template_coverage: number
          total_inferences: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          assembly_coverage?: number
          brain_name: string
          component_coverage?: number
          fallback_inferences?: number
          id?: string
          independence_score?: number
          native_coverage?: number
          native_inferences?: number
          pattern_coverage?: number
          reuse_rate?: number
          template_coverage?: number
          total_inferences?: number
          updated_at?: string
        }
        Update: {
          assembly_coverage?: number
          brain_name?: string
          component_coverage?: number
          fallback_inferences?: number
          id?: string
          independence_score?: number
          native_coverage?: number
          native_inferences?: number
          pattern_coverage?: number
          reuse_rate?: number
          template_coverage?: number
          total_inferences?: number
          updated_at?: string
        }
        Relationships: []
      }
      nexora_brain_independence_score: {
        Row: {
          brain_id: string
          confidence: number
          creativity: number
          id: string
          native_assembly: number
          native_creativity: number
          native_decisions: number
          native_discovery: number
          native_execution: number
          native_knowledge: number
          native_learning: number
          native_memory: number
          native_optimization: number
          native_planning: number
          native_reasoning: number
          native_validation: number
          overall: number
          precision_score: number
          reuse: number
          speed: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          brain_id: string
          confidence?: number
          creativity?: number
          id?: string
          native_assembly?: number
          native_creativity?: number
          native_decisions?: number
          native_discovery?: number
          native_execution?: number
          native_knowledge?: number
          native_learning?: number
          native_memory?: number
          native_optimization?: number
          native_planning?: number
          native_reasoning?: number
          native_validation?: number
          overall?: number
          precision_score?: number
          reuse?: number
          speed?: number
          updated_at?: string
        }
        Update: {
          brain_id?: string
          confidence?: number
          creativity?: number
          id?: string
          native_assembly?: number
          native_creativity?: number
          native_decisions?: number
          native_discovery?: number
          native_execution?: number
          native_knowledge?: number
          native_learning?: number
          native_memory?: number
          native_optimization?: number
          native_planning?: number
          native_reasoning?: number
          native_validation?: number
          overall?: number
          precision_score?: number
          reuse?: number
          speed?: number
          updated_at?: string
        }
        Relationships: []
      }
      nexora_brain_inferences: {
        Row: {
          created_at: string
          error: string | null
          final_response: Json | null
          id: string
          latency_ms: number | null
          master_plan: NonNullable<Json>
          meta: NonNullable<Json>
          native_score: number
          native_sources: NonNullable<Json>
          participating_brains: string[]
          quality_score: number | null
          specialist_outputs: NonNullable<Json>
          status: string
          task: string
          updated_at: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          error?: string | null
          final_response?: Json | null
          id?: string
          latency_ms?: number | null
          master_plan?: NonNullable<Json>
          meta?: NonNullable<Json>
          native_score?: number
          native_sources?: NonNullable<Json>
          participating_brains?: string[]
          quality_score?: number | null
          specialist_outputs?: NonNullable<Json>
          status?: string
          task: string
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          created_at?: string
          error?: string | null
          final_response?: Json | null
          id?: string
          latency_ms?: number | null
          master_plan?: NonNullable<Json>
          meta?: NonNullable<Json>
          native_score?: number
          native_sources?: NonNullable<Json>
          participating_brains?: string[]
          quality_score?: number | null
          specialist_outputs?: NonNullable<Json>
          status?: string
          task?: string
          updated_at?: string
          user_id?: string | null
        }
        Relationships: []
      }
      nexora_brain_internal_validations: {
        Row: {
          assembly_id: string | null
          brain_id: string
          checks: NonNullable<Json>
          created_at: string
          id: string
          issues: NonNullable<Json>
          passed: boolean
          score: number
        }
        ComputedFields: never
        Insert: {
          assembly_id?: string | null
          brain_id: string
          checks?: NonNullable<Json>
          created_at?: string
          id?: string
          issues?: NonNullable<Json>
          passed?: boolean
          score?: number
        }
        Update: {
          assembly_id?: string | null
          brain_id?: string
          checks?: NonNullable<Json>
          created_at?: string
          id?: string
          issues?: NonNullable<Json>
          passed?: boolean
          score?: number
        }
        Relationships: [
          {
            foreignKeyName: "nexora_brain_internal_validations_assembly_id_fkey"
            columns: ["assembly_id"]
            isOneToOne: false
            referencedRelation: "nexora_brain_assemblies"
            referencedColumns: ["id"]
          },
        ]
      }
      nexora_brain_knowledge: {
        Row: {
          brain: string
          category: string
          confidence: number
          context: string
          created_at: string
          id: string
          metadata: NonNullable<Json>
          pattern: string
          relationship_type: string | null
          success_rate: number
          updated_at: string
          usage_count: number
        }
        ComputedFields: never
        Insert: {
          brain: string
          category: string
          confidence?: number
          context: string
          created_at?: string
          id?: string
          metadata?: NonNullable<Json>
          pattern: string
          relationship_type?: string | null
          success_rate?: number
          updated_at?: string
          usage_count?: number
        }
        Update: {
          brain?: string
          category?: string
          confidence?: number
          context?: string
          created_at?: string
          id?: string
          metadata?: NonNullable<Json>
          pattern?: string
          relationship_type?: string | null
          success_rate?: number
          updated_at?: string
          usage_count?: number
        }
        Relationships: []
      }
      nexora_brain_knowledge_blocks: {
        Row: {
          brain: string
          category: string
          created_at: string
          dependencies: NonNullable<Json>
          description: string | null
          id: string
          name: string
          payload: NonNullable<Json>
          quality: number
          status: string
          updated_at: string
          usage_count: number
          version: number
        }
        ComputedFields: never
        Insert: {
          brain: string
          category: string
          created_at?: string
          dependencies?: NonNullable<Json>
          description?: string | null
          id?: string
          name: string
          payload?: NonNullable<Json>
          quality?: number
          status?: string
          updated_at?: string
          usage_count?: number
          version?: number
        }
        Update: {
          brain?: string
          category?: string
          created_at?: string
          dependencies?: NonNullable<Json>
          description?: string | null
          id?: string
          name?: string
          payload?: NonNullable<Json>
          quality?: number
          status?: string
          updated_at?: string
          usage_count?: number
          version?: number
        }
        Relationships: []
      }
      nexora_brain_knowledge_candidates: {
        Row: {
          body: string
          brain_name: string
          confidence: number
          created_at: string
          evidence: NonNullable<Json>
          hypothesis_id: string | null
          id: string
          kind: string
          metadata: NonNullable<Json>
          name: string
          origin: string | null
          promoted_ref: string | null
          quality: number
          risks: NonNullable<Json>
          rollback_ref: string | null
          simulation: NonNullable<Json>
          status: string
          updated_at: string
          used_components: string[]
        }
        ComputedFields: never
        Insert: {
          body: string
          brain_name: string
          confidence?: number
          created_at?: string
          evidence?: NonNullable<Json>
          hypothesis_id?: string | null
          id?: string
          kind: string
          metadata?: NonNullable<Json>
          name: string
          origin?: string | null
          promoted_ref?: string | null
          quality?: number
          risks?: NonNullable<Json>
          rollback_ref?: string | null
          simulation?: NonNullable<Json>
          status?: string
          updated_at?: string
          used_components?: string[]
        }
        Update: {
          body?: string
          brain_name?: string
          confidence?: number
          created_at?: string
          evidence?: NonNullable<Json>
          hypothesis_id?: string | null
          id?: string
          kind?: string
          metadata?: NonNullable<Json>
          name?: string
          origin?: string | null
          promoted_ref?: string | null
          quality?: number
          risks?: NonNullable<Json>
          rollback_ref?: string | null
          simulation?: NonNullable<Json>
          status?: string
          updated_at?: string
          used_components?: string[]
        }
        Relationships: [
          {
            foreignKeyName: "nexora_brain_knowledge_candidates_hypothesis_id_fkey"
            columns: ["hypothesis_id"]
            isOneToOne: false
            referencedRelation: "nexora_brain_hypotheses"
            referencedColumns: ["id"]
          },
        ]
      }
      nexora_brain_knowledge_graph: {
        Row: {
          created_at: string
          id: string
          meta: NonNullable<Json>
          observations: number
          relation: string
          source_brain: string
          target_brain: string
          updated_at: string
          weight: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          meta?: NonNullable<Json>
          observations?: number
          relation?: string
          source_brain: string
          target_brain: string
          updated_at?: string
          weight?: number
        }
        Update: {
          created_at?: string
          id?: string
          meta?: NonNullable<Json>
          observations?: number
          relation?: string
          source_brain?: string
          target_brain?: string
          updated_at?: string
          weight?: number
        }
        Relationships: []
      }
      nexora_brain_knowledge_lifecycle: {
        Row: {
          brain_name: string
          created_at: string
          id: string
          knowledge_id: string
          knowledge_type: string
          metadata: NonNullable<Json>
          stage: string
          transitions: NonNullable<Json>
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          brain_name: string
          created_at?: string
          id?: string
          knowledge_id: string
          knowledge_type: string
          metadata?: NonNullable<Json>
          stage?: string
          transitions?: NonNullable<Json>
          updated_at?: string
        }
        Update: {
          brain_name?: string
          created_at?: string
          id?: string
          knowledge_id?: string
          knowledge_type?: string
          metadata?: NonNullable<Json>
          stage?: string
          transitions?: NonNullable<Json>
          updated_at?: string
        }
        Relationships: []
      }
      nexora_brain_memory: {
        Row: {
          brain_name: string
          confidence_score: number
          created_at: string
          description: string
          flow: string
          id: string
          last_used_at: string | null
          memory_type: string
          metadata: NonNullable<Json>
          source: string
          title: string
          updated_at: string
          usage_count: number
        }
        ComputedFields: never
        Insert: {
          brain_name: string
          confidence_score?: number
          created_at?: string
          description: string
          flow: string
          id?: string
          last_used_at?: string | null
          memory_type: string
          metadata?: NonNullable<Json>
          source: string
          title: string
          updated_at?: string
          usage_count?: number
        }
        Update: {
          brain_name?: string
          confidence_score?: number
          created_at?: string
          description?: string
          flow?: string
          id?: string
          last_used_at?: string | null
          memory_type?: string
          metadata?: NonNullable<Json>
          source?: string
          title?: string
          updated_at?: string
          usage_count?: number
        }
        Relationships: []
      }
      nexora_brain_messages: {
        Row: {
          correlation_id: string | null
          created_at: string
          from_brain: string
          id: string
          intent: string
          payload: NonNullable<Json>
          responded_at: string | null
          response: Json | null
          status: string
          to_brain: string
        }
        ComputedFields: never
        Insert: {
          correlation_id?: string | null
          created_at?: string
          from_brain: string
          id?: string
          intent: string
          payload?: NonNullable<Json>
          responded_at?: string | null
          response?: Json | null
          status?: string
          to_brain: string
        }
        Update: {
          correlation_id?: string | null
          created_at?: string
          from_brain?: string
          id?: string
          intent?: string
          payload?: NonNullable<Json>
          responded_at?: string | null
          response?: Json | null
          status?: string
          to_brain?: string
        }
        Relationships: []
      }
      nexora_brain_meta_learning: {
        Row: {
          brain_name: string
          created_at: string
          efficiency: number
          failures: number
          gains: number
          id: string
          metadata: NonNullable<Json>
          retention: number
          speed: number
          strategy: string
          time_ms: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          brain_name: string
          created_at?: string
          efficiency?: number
          failures?: number
          gains?: number
          id?: string
          metadata?: NonNullable<Json>
          retention?: number
          speed?: number
          strategy: string
          time_ms?: number
          updated_at?: string
        }
        Update: {
          brain_name?: string
          created_at?: string
          efficiency?: number
          failures?: number
          gains?: number
          id?: string
          metadata?: NonNullable<Json>
          retention?: number
          speed?: number
          strategy?: string
          time_ms?: number
          updated_at?: string
        }
        Relationships: []
      }
      nexora_brain_meta_strategies: {
        Row: {
          best_option: string | null
          brain: string
          confidence: number
          created_at: string
          dimension: string
          finding: string
          id: string
          metrics: NonNullable<Json>
          samples: number
          status: string
          updated_at: string
          worst_option: string | null
        }
        ComputedFields: never
        Insert: {
          best_option?: string | null
          brain: string
          confidence?: number
          created_at?: string
          dimension: string
          finding: string
          id?: string
          metrics?: NonNullable<Json>
          samples?: number
          status?: string
          updated_at?: string
          worst_option?: string | null
        }
        Update: {
          best_option?: string | null
          brain?: string
          confidence?: number
          created_at?: string
          dimension?: string
          finding?: string
          id?: string
          metrics?: NonNullable<Json>
          samples?: number
          status?: string
          updated_at?: string
          worst_option?: string | null
        }
        Relationships: []
      }
      nexora_brain_metrics: {
        Row: {
          accuracy: number
          attention_score: number
          brain: string
          brain_name: string | null
          confidence_average: number
          cost_score: number
          decision_quality: number
          executions: number
          fallback_rate: number
          goal_completion_rate: number
          id: string
          independence_score: number
          native_resolution_rate: number
          planning_quality: number
          reasoning_depth: number
          reuse_rate: number
          speed: number
          total_score: number
          updated_at: string
          verification_rate: number
          working_memory_efficiency: number
        }
        ComputedFields: never
        Insert: {
          accuracy?: number
          attention_score?: number
          brain: string
          brain_name?: string | null
          confidence_average?: number
          cost_score?: number
          decision_quality?: number
          executions?: number
          fallback_rate?: number
          goal_completion_rate?: number
          id?: string
          independence_score?: number
          native_resolution_rate?: number
          planning_quality?: number
          reasoning_depth?: number
          reuse_rate?: number
          speed?: number
          total_score?: number
          updated_at?: string
          verification_rate?: number
          working_memory_efficiency?: number
        }
        Update: {
          accuracy?: number
          attention_score?: number
          brain?: string
          brain_name?: string | null
          confidence_average?: number
          cost_score?: number
          decision_quality?: number
          executions?: number
          fallback_rate?: number
          goal_completion_rate?: number
          id?: string
          independence_score?: number
          native_resolution_rate?: number
          planning_quality?: number
          reasoning_depth?: number
          reuse_rate?: number
          speed?: number
          total_score?: number
          updated_at?: string
          verification_rate?: number
          working_memory_efficiency?: number
        }
        Relationships: []
      }
      nexora_brain_pattern_discoveries: {
        Row: {
          brain_id: string
          confidence: number
          created_at: string
          domain: string
          evidence: NonNullable<Json>
          id: string
          pattern: string
          status: string
        }
        ComputedFields: never
        Insert: {
          brain_id: string
          confidence?: number
          created_at?: string
          domain: string
          evidence?: NonNullable<Json>
          id?: string
          pattern: string
          status?: string
        }
        Update: {
          brain_id?: string
          confidence?: number
          created_at?: string
          domain?: string
          evidence?: NonNullable<Json>
          id?: string
          pattern?: string
          status?: string
        }
        Relationships: []
      }
      nexora_brain_patterns: {
        Row: {
          active: boolean
          brain_name: string
          created_at: string
          failure_count: number
          id: string
          keywords: string[]
          meta: NonNullable<Json>
          output: string
          quality: number
          reuse_count: number
          signature: string
          success_count: number
          updated_at: string
          version: number
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          brain_name: string
          created_at?: string
          failure_count?: number
          id?: string
          keywords?: string[]
          meta?: NonNullable<Json>
          output: string
          quality?: number
          reuse_count?: number
          signature: string
          success_count?: number
          updated_at?: string
          version?: number
        }
        Update: {
          active?: boolean
          brain_name?: string
          created_at?: string
          failure_count?: number
          id?: string
          keywords?: string[]
          meta?: NonNullable<Json>
          output?: string
          quality?: number
          reuse_count?: number
          signature?: string
          success_count?: number
          updated_at?: string
          version?: number
        }
        Relationships: []
      }
      nexora_brain_perceptions: {
        Row: {
          brain: string
          complexity: number
          context: NonNullable<Json>
          created_at: string
          domain: string | null
          execution_ref: string | null
          id: string
          intent: string | null
          priority: number
          risk: number
          subtasks: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          brain: string
          complexity?: number
          context?: NonNullable<Json>
          created_at?: string
          domain?: string | null
          execution_ref?: string | null
          id?: string
          intent?: string | null
          priority?: number
          risk?: number
          subtasks?: NonNullable<Json>
        }
        Update: {
          brain?: string
          complexity?: number
          context?: NonNullable<Json>
          created_at?: string
          domain?: string | null
          execution_ref?: string | null
          id?: string
          intent?: string | null
          priority?: number
          risk?: number
          subtasks?: NonNullable<Json>
        }
        Relationships: []
      }
      nexora_brain_performance: {
        Row: {
          approval_rate: number
          average_final_score: number
          average_score: number
          best_patterns: NonNullable<Json>
          brain_name: string
          common_failures: NonNullable<Json>
          evolution_score: number
          flow: string
          id: string
          total_generations: number
          updated_at: string
          worst_patterns: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          approval_rate?: number
          average_final_score?: number
          average_score?: number
          best_patterns?: NonNullable<Json>
          brain_name: string
          common_failures?: NonNullable<Json>
          evolution_score?: number
          flow: string
          id?: string
          total_generations?: number
          updated_at?: string
          worst_patterns?: NonNullable<Json>
        }
        Update: {
          approval_rate?: number
          average_final_score?: number
          average_score?: number
          best_patterns?: NonNullable<Json>
          brain_name?: string
          common_failures?: NonNullable<Json>
          evolution_score?: number
          flow?: string
          id?: string
          total_generations?: number
          updated_at?: string
          worst_patterns?: NonNullable<Json>
        }
        Relationships: []
      }
      nexora_brain_plans: {
        Row: {
          assignments: NonNullable<Json>
          consensus_score: number | null
          coordinator: string
          created_at: string
          final_output: string | null
          id: string
          metadata: NonNullable<Json>
          status: string
          subtasks: NonNullable<Json>
          task: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          assignments?: NonNullable<Json>
          consensus_score?: number | null
          coordinator?: string
          created_at?: string
          final_output?: string | null
          id?: string
          metadata?: NonNullable<Json>
          status?: string
          subtasks?: NonNullable<Json>
          task: string
          updated_at?: string
        }
        Update: {
          assignments?: NonNullable<Json>
          consensus_score?: number | null
          coordinator?: string
          created_at?: string
          final_output?: string | null
          id?: string
          metadata?: NonNullable<Json>
          status?: string
          subtasks?: NonNullable<Json>
          task?: string
          updated_at?: string
        }
        Relationships: []
      }
      nexora_brain_plans_internal: {
        Row: {
          brain: string
          created_at: string
          dependencies: NonNullable<Json>
          execution_ref: string | null
          id: string
          priority: number
          quality: number
          steps: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          brain: string
          created_at?: string
          dependencies?: NonNullable<Json>
          execution_ref?: string | null
          id?: string
          priority?: number
          quality?: number
          steps?: NonNullable<Json>
        }
        Update: {
          brain?: string
          created_at?: string
          dependencies?: NonNullable<Json>
          execution_ref?: string | null
          id?: string
          priority?: number
          quality?: number
          steps?: NonNullable<Json>
        }
        Relationships: []
      }
      nexora_brain_problem_library: {
        Row: {
          brain: string
          cause: string | null
          context: string | null
          created_at: string
          difficulty: number
          frequency: number
          id: string
          impact: number
          keywords: NonNullable<Json>
          title: string
          updated_at: string
          version: number
        }
        ComputedFields: never
        Insert: {
          brain: string
          cause?: string | null
          context?: string | null
          created_at?: string
          difficulty?: number
          frequency?: number
          id?: string
          impact?: number
          keywords?: NonNullable<Json>
          title: string
          updated_at?: string
          version?: number
        }
        Update: {
          brain?: string
          cause?: string | null
          context?: string | null
          created_at?: string
          difficulty?: number
          frequency?: number
          id?: string
          impact?: number
          keywords?: NonNullable<Json>
          title?: string
          updated_at?: string
          version?: number
        }
        Relationships: []
      }
      nexora_brain_reasoning_chains: {
        Row: {
          blocks_used: NonNullable<Json>
          brain_id: string
          chain: NonNullable<Json>
          concepts_used: NonNullable<Json>
          confidence: number
          created_at: string
          depth: number
          id: string
          patterns_used: NonNullable<Json>
          plan_id: string | null
        }
        ComputedFields: never
        Insert: {
          blocks_used?: NonNullable<Json>
          brain_id: string
          chain?: NonNullable<Json>
          concepts_used?: NonNullable<Json>
          confidence?: number
          created_at?: string
          depth?: number
          id?: string
          patterns_used?: NonNullable<Json>
          plan_id?: string | null
        }
        Update: {
          blocks_used?: NonNullable<Json>
          brain_id?: string
          chain?: NonNullable<Json>
          concepts_used?: NonNullable<Json>
          confidence?: number
          created_at?: string
          depth?: number
          id?: string
          patterns_used?: NonNullable<Json>
          plan_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "nexora_brain_reasoning_chains_plan_id_fkey"
            columns: ["plan_id"]
            isOneToOne: false
            referencedRelation: "nexora_brain_execution_plans"
            referencedColumns: ["id"]
          },
        ]
      }
      nexora_brain_reasoning_library: {
        Row: {
          approved: boolean
          brain: string
          created_at: string
          domain: string | null
          id: string
          outcome: string | null
          quality: number
          steps: NonNullable<Json>
          title: string
          usage_count: number
          version: number
        }
        ComputedFields: never
        Insert: {
          approved?: boolean
          brain: string
          created_at?: string
          domain?: string | null
          id?: string
          outcome?: string | null
          quality?: number
          steps?: NonNullable<Json>
          title: string
          usage_count?: number
          version?: number
        }
        Update: {
          approved?: boolean
          brain?: string
          created_at?: string
          domain?: string | null
          id?: string
          outcome?: string | null
          quality?: number
          steps?: NonNullable<Json>
          title?: string
          usage_count?: number
          version?: number
        }
        Relationships: []
      }
      nexora_brain_reasoning_models: {
        Row: {
          brain: string
          confidence: number
          cost: number
          created_at: string
          definition: NonNullable<Json>
          description: string | null
          failure_count: number
          id: string
          innovation: number
          kind: string
          name: string
          precision: number
          quality: number
          reuse: number
          speed: number
          status: string
          success_count: number
          updated_at: string
          version: number
        }
        ComputedFields: never
        Insert: {
          brain: string
          confidence?: number
          cost?: number
          created_at?: string
          definition?: NonNullable<Json>
          description?: string | null
          failure_count?: number
          id?: string
          innovation?: number
          kind: string
          name: string
          precision?: number
          quality?: number
          reuse?: number
          speed?: number
          status?: string
          success_count?: number
          updated_at?: string
          version?: number
        }
        Update: {
          brain?: string
          confidence?: number
          cost?: number
          created_at?: string
          definition?: NonNullable<Json>
          description?: string | null
          failure_count?: number
          id?: string
          innovation?: number
          kind?: string
          name?: string
          precision?: number
          quality?: number
          reuse?: number
          speed?: number
          status?: string
          success_count?: number
          updated_at?: string
          version?: number
        }
        Relationships: []
      }
      nexora_brain_reasoning_traces: {
        Row: {
          alternatives: NonNullable<Json>
          brain_name: string
          chosen: Json | null
          confidence: number
          created_at: string
          gaps: NonNullable<Json>
          id: string
          justification: string | null
          metadata: NonNullable<Json>
          parts: NonNullable<Json>
          problem: string | null
          task: string
        }
        ComputedFields: never
        Insert: {
          alternatives?: NonNullable<Json>
          brain_name: string
          chosen?: Json | null
          confidence?: number
          created_at?: string
          gaps?: NonNullable<Json>
          id?: string
          justification?: string | null
          metadata?: NonNullable<Json>
          parts?: NonNullable<Json>
          problem?: string | null
          task: string
        }
        Update: {
          alternatives?: NonNullable<Json>
          brain_name?: string
          chosen?: Json | null
          confidence?: number
          created_at?: string
          gaps?: NonNullable<Json>
          id?: string
          justification?: string | null
          metadata?: NonNullable<Json>
          parts?: NonNullable<Json>
          problem?: string | null
          task?: string
        }
        Relationships: []
      }
      nexora_brain_refactors: {
        Row: {
          brain: string
          created_at: string
          evidence: NonNullable<Json>
          id: string
          impact: number
          reason: string | null
          risk: number
          rollback: string | null
          simulation: NonNullable<Json>
          status: string
          suggestion: string
          target: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          brain: string
          created_at?: string
          evidence?: NonNullable<Json>
          id?: string
          impact?: number
          reason?: string | null
          risk?: number
          rollback?: string | null
          simulation?: NonNullable<Json>
          status?: string
          suggestion: string
          target: string
          updated_at?: string
        }
        Update: {
          brain?: string
          created_at?: string
          evidence?: NonNullable<Json>
          id?: string
          impact?: number
          reason?: string | null
          risk?: number
          rollback?: string | null
          simulation?: NonNullable<Json>
          status?: string
          suggestion?: string
          target?: string
          updated_at?: string
        }
        Relationships: []
      }
      nexora_brain_reflections: {
        Row: {
          brain: string
          created_at: string
          evidence: NonNullable<Json>
          finding: string
          frequency: number
          id: string
          impact: number
          kind: string
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          brain: string
          created_at?: string
          evidence?: NonNullable<Json>
          finding: string
          frequency?: number
          id?: string
          impact?: number
          kind: string
          status?: string
          updated_at?: string
        }
        Update: {
          brain?: string
          created_at?: string
          evidence?: NonNullable<Json>
          finding?: string
          frequency?: number
          id?: string
          impact?: number
          kind?: string
          status?: string
          updated_at?: string
        }
        Relationships: []
      }
      nexora_brain_registry: {
        Row: {
          active: boolean
          brain_name: string
          created_at: string
          flow: string
          id: string
          input_type: string
          meta: NonNullable<Json>
          output_type: string
          purpose: string
          quality_profile: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          brain_name: string
          created_at?: string
          flow: string
          id?: string
          input_type?: string
          meta?: NonNullable<Json>
          output_type?: string
          purpose: string
          quality_profile?: string
          updated_at?: string
        }
        Update: {
          active?: boolean
          brain_name?: string
          created_at?: string
          flow?: string
          id?: string
          input_type?: string
          meta?: NonNullable<Json>
          output_type?: string
          purpose?: string
          quality_profile?: string
          updated_at?: string
        }
        Relationships: []
      }
      nexora_brain_reputation: {
        Row: {
          autonomy_score: number
          brain_name: string
          collaboration_score: number
          experience_score: number
          freedom_level: string
          independence_score: number
          innovation_score: number
          metadata: NonNullable<Json>
          quality_score: number
          stability_score: number
          trust_score: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          autonomy_score?: number
          brain_name: string
          collaboration_score?: number
          experience_score?: number
          freedom_level?: string
          independence_score?: number
          innovation_score?: number
          metadata?: NonNullable<Json>
          quality_score?: number
          stability_score?: number
          trust_score?: number
          updated_at?: string
        }
        Update: {
          autonomy_score?: number
          brain_name?: string
          collaboration_score?: number
          experience_score?: number
          freedom_level?: string
          independence_score?: number
          innovation_score?: number
          metadata?: NonNullable<Json>
          quality_score?: number
          stability_score?: number
          trust_score?: number
          updated_at?: string
        }
        Relationships: []
      }
      nexora_brain_rules: {
        Row: {
          active: boolean
          category: string
          content: string
          created_at: string
          created_by: string | null
          enforcement: string
          id: string
          keywords: string[]
          priority: number
          scope: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          category: string
          content: string
          created_at?: string
          created_by?: string | null
          enforcement?: string
          id?: string
          keywords?: string[]
          priority?: number
          scope?: string
          title: string
          updated_at?: string
        }
        Update: {
          active?: boolean
          category?: string
          content?: string
          created_at?: string
          created_by?: string | null
          enforcement?: string
          id?: string
          keywords?: string[]
          priority?: number
          scope?: string
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      nexora_brain_self_analysis: {
        Row: {
          brain: string
          could_improve: NonNullable<Json>
          created_at: string
          did_well: NonNullable<Json>
          did_wrong: NonNullable<Json>
          execution_ref: string | null
          flow: string | null
          id: string
          lessons: NonNullable<Json>
          metadata: NonNullable<Json>
          repeated_errors: NonNullable<Json>
          reusable_hits: NonNullable<Json>
          score: number
          wasted_knowledge: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          brain: string
          could_improve?: NonNullable<Json>
          created_at?: string
          did_well?: NonNullable<Json>
          did_wrong?: NonNullable<Json>
          execution_ref?: string | null
          flow?: string | null
          id?: string
          lessons?: NonNullable<Json>
          metadata?: NonNullable<Json>
          repeated_errors?: NonNullable<Json>
          reusable_hits?: NonNullable<Json>
          score?: number
          wasted_knowledge?: NonNullable<Json>
        }
        Update: {
          brain?: string
          could_improve?: NonNullable<Json>
          created_at?: string
          did_well?: NonNullable<Json>
          did_wrong?: NonNullable<Json>
          execution_ref?: string | null
          flow?: string | null
          id?: string
          lessons?: NonNullable<Json>
          metadata?: NonNullable<Json>
          repeated_errors?: NonNullable<Json>
          reusable_hits?: NonNullable<Json>
          score?: number
          wasted_knowledge?: NonNullable<Json>
        }
        Relationships: []
      }
      nexora_brain_self_critique: {
        Row: {
          brain_name: string
          created_at: string
          how_to_improve: string | null
          id: string
          inference_id: string | null
          quality: number | null
          what_to_forget: string | null
          what_to_learn: string | null
          what_went_well: string | null
          what_went_wrong: string | null
        }
        ComputedFields: never
        Insert: {
          brain_name: string
          created_at?: string
          how_to_improve?: string | null
          id?: string
          inference_id?: string | null
          quality?: number | null
          what_to_forget?: string | null
          what_to_learn?: string | null
          what_went_well?: string | null
          what_went_wrong?: string | null
        }
        Update: {
          brain_name?: string
          created_at?: string
          how_to_improve?: string | null
          id?: string
          inference_id?: string | null
          quality?: number | null
          what_to_forget?: string | null
          what_to_learn?: string | null
          what_went_well?: string | null
          what_went_wrong?: string | null
        }
        Relationships: []
      }
      nexora_brain_self_programming: {
        Row: {
          action: string
          brain: string
          confidence: number
          created_at: string
          id: string
          impact: number
          justification: string | null
          payload: NonNullable<Json>
          risk: number
          rollback: string | null
          status: string
          summary: string | null
          updated_at: string
          version: number
        }
        ComputedFields: never
        Insert: {
          action: string
          brain: string
          confidence?: number
          created_at?: string
          id?: string
          impact?: number
          justification?: string | null
          payload?: NonNullable<Json>
          risk?: number
          rollback?: string | null
          status?: string
          summary?: string | null
          updated_at?: string
          version?: number
        }
        Update: {
          action?: string
          brain?: string
          confidence?: number
          created_at?: string
          id?: string
          impact?: number
          justification?: string | null
          payload?: NonNullable<Json>
          risk?: number
          rollback?: string | null
          status?: string
          summary?: string | null
          updated_at?: string
          version?: number
        }
        Relationships: []
      }
      nexora_brain_simulations: {
        Row: {
          blueprint_id: string | null
          cognitive_cost: number
          confidence: number
          created_at: string
          id: string
          impact_score: number
          net_gain: number
          passed_quality_gate: boolean
          quality: number
          results: NonNullable<Json>
          scenarios: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          blueprint_id?: string | null
          cognitive_cost?: number
          confidence?: number
          created_at?: string
          id?: string
          impact_score?: number
          net_gain?: number
          passed_quality_gate?: boolean
          quality?: number
          results?: NonNullable<Json>
          scenarios?: NonNullable<Json>
        }
        Update: {
          blueprint_id?: string | null
          cognitive_cost?: number
          confidence?: number
          created_at?: string
          id?: string
          impact_score?: number
          net_gain?: number
          passed_quality_gate?: boolean
          quality?: number
          results?: NonNullable<Json>
          scenarios?: NonNullable<Json>
        }
        Relationships: [
          {
            foreignKeyName: "nexora_brain_simulations_blueprint_id_fkey"
            columns: ["blueprint_id"]
            isOneToOne: false
            referencedRelation: "nexora_brain_blueprints"
            referencedColumns: ["id"]
          },
        ]
      }
      nexora_brain_skill_tree: {
        Row: {
          brain_name: string
          created_at: string
          id: string
          level: number
          parent_skill: string | null
          requirements: NonNullable<Json>
          skill: string
          unlocked: boolean
          unlocks: NonNullable<Json>
          updated_at: string
          xp: number
        }
        ComputedFields: never
        Insert: {
          brain_name: string
          created_at?: string
          id?: string
          level?: number
          parent_skill?: string | null
          requirements?: NonNullable<Json>
          skill: string
          unlocked?: boolean
          unlocks?: NonNullable<Json>
          updated_at?: string
          xp?: number
        }
        Update: {
          brain_name?: string
          created_at?: string
          id?: string
          level?: number
          parent_skill?: string | null
          requirements?: NonNullable<Json>
          skill?: string
          unlocked?: boolean
          unlocks?: NonNullable<Json>
          updated_at?: string
          xp?: number
        }
        Relationships: []
      }
      nexora_brain_solution_library: {
        Row: {
          avg_time_ms: number
          brain: string
          cons: NonNullable<Json>
          created_at: string
          fails_when: NonNullable<Json>
          id: string
          name: string
          prerequisites: NonNullable<Json>
          problem_id: string | null
          pros: NonNullable<Json>
          quality: number
          reuse_rate: number
          status: string
          updated_at: string
          version: number
          works_when: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          avg_time_ms?: number
          brain: string
          cons?: NonNullable<Json>
          created_at?: string
          fails_when?: NonNullable<Json>
          id?: string
          name: string
          prerequisites?: NonNullable<Json>
          problem_id?: string | null
          pros?: NonNullable<Json>
          quality?: number
          reuse_rate?: number
          status?: string
          updated_at?: string
          version?: number
          works_when?: NonNullable<Json>
        }
        Update: {
          avg_time_ms?: number
          brain?: string
          cons?: NonNullable<Json>
          created_at?: string
          fails_when?: NonNullable<Json>
          id?: string
          name?: string
          prerequisites?: NonNullable<Json>
          problem_id?: string | null
          pros?: NonNullable<Json>
          quality?: number
          reuse_rate?: number
          status?: string
          updated_at?: string
          version?: number
          works_when?: NonNullable<Json>
        }
        Relationships: [
          {
            foreignKeyName: "nexora_brain_solution_library_problem_id_fkey"
            columns: ["problem_id"]
            isOneToOne: false
            referencedRelation: "nexora_brain_problem_library"
            referencedColumns: ["id"]
          },
        ]
      }
      nexora_brain_specialist_proposals: {
        Row: {
          created_at: string
          domain: string
          evidence: NonNullable<Json>
          id: string
          load_score: number
          parent_brain: string | null
          proposed_name: string
          status: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          domain: string
          evidence?: NonNullable<Json>
          id?: string
          load_score?: number
          parent_brain?: string | null
          proposed_name: string
          status?: string
        }
        Update: {
          created_at?: string
          domain?: string
          evidence?: NonNullable<Json>
          id?: string
          load_score?: number
          parent_brain?: string | null
          proposed_name?: string
          status?: string
        }
        Relationships: []
      }
      nexora_brain_specializations: {
        Row: {
          avg_quality: number
          brain: string
          created_at: string
          id: string
          label: string
          runs: number
          scenario_key: string
          stability: number
          tier: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          avg_quality?: number
          brain: string
          created_at?: string
          id?: string
          label: string
          runs?: number
          scenario_key: string
          stability?: number
          tier?: string
          updated_at?: string
        }
        Update: {
          avg_quality?: number
          brain?: string
          created_at?: string
          id?: string
          label?: string
          runs?: number
          scenario_key?: string
          stability?: number
          tier?: string
          updated_at?: string
        }
        Relationships: []
      }
      nexora_brain_strategic_plans: {
        Row: {
          confidence: number
          created_at: string
          gap: string
          id: string
          impact: number
          necessity: number
          objective: string
          outcome: NonNullable<Json>
          priority: number
          scenario_key: string
          status: string
          steps: NonNullable<Json>
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          confidence?: number
          created_at?: string
          gap: string
          id?: string
          impact?: number
          necessity?: number
          objective: string
          outcome?: NonNullable<Json>
          priority?: number
          scenario_key: string
          status?: string
          steps?: NonNullable<Json>
          updated_at?: string
        }
        Update: {
          confidence?: number
          created_at?: string
          gap?: string
          id?: string
          impact?: number
          necessity?: number
          objective?: string
          outcome?: NonNullable<Json>
          priority?: number
          scenario_key?: string
          status?: string
          steps?: NonNullable<Json>
          updated_at?: string
        }
        Relationships: []
      }
      nexora_brain_strategies: {
        Row: {
          brain: string
          confidence: number
          cost: number
          created_at: string
          description: string | null
          failure_count: number
          id: string
          innovation: number
          kind: string
          name: string
          payload: NonNullable<Json>
          precision: number
          quality: number
          rationale: string | null
          reuse: number
          speed: number
          status: string
          success_count: number
          updated_at: string
          version: number
        }
        ComputedFields: never
        Insert: {
          brain: string
          confidence?: number
          cost?: number
          created_at?: string
          description?: string | null
          failure_count?: number
          id?: string
          innovation?: number
          kind?: string
          name: string
          payload?: NonNullable<Json>
          precision?: number
          quality?: number
          rationale?: string | null
          reuse?: number
          speed?: number
          status?: string
          success_count?: number
          updated_at?: string
          version?: number
        }
        Update: {
          brain?: string
          confidence?: number
          cost?: number
          created_at?: string
          description?: string | null
          failure_count?: number
          id?: string
          innovation?: number
          kind?: string
          name?: string
          payload?: NonNullable<Json>
          precision?: number
          quality?: number
          rationale?: string | null
          reuse?: number
          speed?: number
          status?: string
          success_count?: number
          updated_at?: string
          version?: number
        }
        Relationships: []
      }
      nexora_brain_strategy_selection: {
        Row: {
          avg_quality: number
          brain_id: string
          id: string
          losses: number
          strategy: string
          task_type: string
          updated_at: string
          weight: number
          wins: number
        }
        ComputedFields: never
        Insert: {
          avg_quality?: number
          brain_id: string
          id?: string
          losses?: number
          strategy: string
          task_type: string
          updated_at?: string
          weight?: number
          wins?: number
        }
        Update: {
          avg_quality?: number
          brain_id?: string
          id?: string
          losses?: number
          strategy?: string
          task_type?: string
          updated_at?: string
          weight?: number
          wins?: number
        }
        Relationships: []
      }
      nexora_brain_task_understanding: {
        Row: {
          brain_id: string
          confidence: number
          constraints: NonNullable<Json>
          context: NonNullable<Json>
          created_at: string
          dependencies: NonNullable<Json>
          id: string
          objective: string | null
          priorities: NonNullable<Json>
          success_criteria: NonNullable<Json>
          task_ref: string | null
        }
        ComputedFields: never
        Insert: {
          brain_id: string
          confidence?: number
          constraints?: NonNullable<Json>
          context?: NonNullable<Json>
          created_at?: string
          dependencies?: NonNullable<Json>
          id?: string
          objective?: string | null
          priorities?: NonNullable<Json>
          success_criteria?: NonNullable<Json>
          task_ref?: string | null
        }
        Update: {
          brain_id?: string
          confidence?: number
          constraints?: NonNullable<Json>
          context?: NonNullable<Json>
          created_at?: string
          dependencies?: NonNullable<Json>
          id?: string
          objective?: string | null
          priorities?: NonNullable<Json>
          success_criteria?: NonNullable<Json>
          task_ref?: string | null
        }
        Relationships: []
      }
      nexora_brain_teams: {
        Row: {
          avg_quality: number
          best_quality: number
          brains: string[]
          created_at: string
          id: string
          last_quality: number
          runs: number
          scenario_key: string
          team_hash: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          avg_quality?: number
          best_quality?: number
          brains: string[]
          created_at?: string
          id?: string
          last_quality?: number
          runs?: number
          scenario_key: string
          team_hash: string
          updated_at?: string
        }
        Update: {
          avg_quality?: number
          best_quality?: number
          brains?: string[]
          created_at?: string
          id?: string
          last_quality?: number
          runs?: number
          scenario_key?: string
          team_hash?: string
          updated_at?: string
        }
        Relationships: []
      }
      nexora_brain_templates: {
        Row: {
          active: boolean
          body: string
          brain_name: string
          created_at: string
          id: string
          keywords: string[]
          meta: NonNullable<Json>
          name: string
          quality: number
          reuse_count: number
          updated_at: string
          version: number
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          body: string
          brain_name: string
          created_at?: string
          id?: string
          keywords?: string[]
          meta?: NonNullable<Json>
          name: string
          quality?: number
          reuse_count?: number
          updated_at?: string
          version?: number
        }
        Update: {
          active?: boolean
          body?: string
          brain_name?: string
          created_at?: string
          id?: string
          keywords?: string[]
          meta?: NonNullable<Json>
          name?: string
          quality?: number
          reuse_count?: number
          updated_at?: string
          version?: number
        }
        Relationships: []
      }
      nexora_brain_topology_signals: {
        Row: {
          brains: NonNullable<Json>
          confidence: number
          created_at: string
          evidence: NonNullable<Json>
          id: string
          kind: string
          reason: string | null
          status: string
        }
        ComputedFields: never
        Insert: {
          brains?: NonNullable<Json>
          confidence?: number
          created_at?: string
          evidence?: NonNullable<Json>
          id?: string
          kind: string
          reason?: string | null
          status?: string
        }
        Update: {
          brains?: NonNullable<Json>
          confidence?: number
          created_at?: string
          evidence?: NonNullable<Json>
          id?: string
          kind?: string
          reason?: string | null
          status?: string
        }
        Relationships: []
      }
      nexora_brain_verifications: {
        Row: {
          better_alternative: boolean
          brain: string
          created_at: string
          execution_ref: string | null
          has_conflict: boolean
          has_inconsistency: boolean
          id: string
          notes: NonNullable<Json>
          passed: boolean
          resolves_problem: boolean
          score: number
        }
        ComputedFields: never
        Insert: {
          better_alternative?: boolean
          brain: string
          created_at?: string
          execution_ref?: string | null
          has_conflict?: boolean
          has_inconsistency?: boolean
          id?: string
          notes?: NonNullable<Json>
          passed?: boolean
          resolves_problem?: boolean
          score?: number
        }
        Update: {
          better_alternative?: boolean
          brain?: string
          created_at?: string
          execution_ref?: string | null
          has_conflict?: boolean
          has_inconsistency?: boolean
          id?: string
          notes?: NonNullable<Json>
          passed?: boolean
          resolves_problem?: boolean
          score?: number
        }
        Relationships: []
      }
      nexora_brain_versions: {
        Row: {
          brain_name: string
          configuration: NonNullable<Json>
          created_at: string
          flow: string
          id: string
          prompt_rules: NonNullable<Json>
          quality_profile: string | null
          status: string
          version: number
        }
        ComputedFields: never
        Insert: {
          brain_name: string
          configuration?: NonNullable<Json>
          created_at?: string
          flow: string
          id?: string
          prompt_rules?: NonNullable<Json>
          quality_profile?: string | null
          status?: string
          version: number
        }
        Update: {
          brain_name?: string
          configuration?: NonNullable<Json>
          created_at?: string
          flow?: string
          id?: string
          prompt_rules?: NonNullable<Json>
          quality_profile?: string | null
          status?: string
          version?: number
        }
        Relationships: []
      }
      nexora_creative_jobs: {
        Row: {
          asset_path: string | null
          attempts: number
          audio_url: string | null
          claimed_at: string | null
          claimed_by: string | null
          cost: number
          created_at: string
          error: string | null
          finished_at: string | null
          id: string
          input: NonNullable<Json>
          lock_token: string | null
          locked_until: string | null
          media_type: string | null
          poll_count: number
          progress: number
          provider: string | null
          provider_job_id: string | null
          result: Json | null
          retry_after: string | null
          segment_index: number
          segment_total: number
          segment_urls: NonNullable<Json>
          spec: Json | null
          started_at: string | null
          state: string
          status: string
          unlimited: boolean
          updated_at: string
          user_id: string
          video_url: string | null
        }
        ComputedFields: never
        Insert: {
          asset_path?: string | null
          attempts?: number
          audio_url?: string | null
          claimed_at?: string | null
          claimed_by?: string | null
          cost?: number
          created_at?: string
          error?: string | null
          finished_at?: string | null
          id?: string
          input: NonNullable<Json>
          lock_token?: string | null
          locked_until?: string | null
          media_type?: string | null
          poll_count?: number
          progress?: number
          provider?: string | null
          provider_job_id?: string | null
          result?: Json | null
          retry_after?: string | null
          segment_index?: number
          segment_total?: number
          segment_urls?: NonNullable<Json>
          spec?: Json | null
          started_at?: string | null
          state?: string
          status?: string
          unlimited?: boolean
          updated_at?: string
          user_id: string
          video_url?: string | null
        }
        Update: {
          asset_path?: string | null
          attempts?: number
          audio_url?: string | null
          claimed_at?: string | null
          claimed_by?: string | null
          cost?: number
          created_at?: string
          error?: string | null
          finished_at?: string | null
          id?: string
          input?: NonNullable<Json>
          lock_token?: string | null
          locked_until?: string | null
          media_type?: string | null
          poll_count?: number
          progress?: number
          provider?: string | null
          provider_job_id?: string | null
          result?: Json | null
          retry_after?: string | null
          segment_index?: number
          segment_total?: number
          segment_urls?: NonNullable<Json>
          spec?: Json | null
          started_at?: string | null
          state?: string
          status?: string
          unlimited?: boolean
          updated_at?: string
          user_id?: string
          video_url?: string | null
        }
        Relationships: []
      }
      nexora_creative_quality_standard: {
        Row: {
          analysis: NonNullable<Json>
          color_tokens: string[]
          created_at: string
          duration_seconds: number | null
          forbidden_tokens: string[]
          fps: number | null
          height: number
          id: string
          is_active: boolean
          label: string
          lighting_tokens: string[]
          media_type: string
          motion_tokens: string[]
          quality_score: number
          realism_tokens: string[]
          resolution_tier: string
          scope: string
          storage_path: string
          weight: number
          width: number
        }
        ComputedFields: never
        Insert: {
          analysis?: NonNullable<Json>
          color_tokens?: string[]
          created_at?: string
          duration_seconds?: number | null
          forbidden_tokens?: string[]
          fps?: number | null
          height: number
          id?: string
          is_active?: boolean
          label: string
          lighting_tokens?: string[]
          media_type: string
          motion_tokens?: string[]
          quality_score?: number
          realism_tokens?: string[]
          resolution_tier?: string
          scope?: string
          storage_path: string
          weight?: number
          width: number
        }
        Update: {
          analysis?: NonNullable<Json>
          color_tokens?: string[]
          created_at?: string
          duration_seconds?: number | null
          forbidden_tokens?: string[]
          fps?: number | null
          height?: number
          id?: string
          is_active?: boolean
          label?: string
          lighting_tokens?: string[]
          media_type?: string
          motion_tokens?: string[]
          quality_score?: number
          realism_tokens?: string[]
          resolution_tier?: string
          scope?: string
          storage_path?: string
          weight?: number
          width?: number
        }
        Relationships: []
      }
      nexora_creative_references: {
        Row: {
          aspect: string
          category: string
          created_at: string
          id: string
          tags: string[]
          url: string
        }
        ComputedFields: never
        Insert: {
          aspect?: string
          category?: string
          created_at?: string
          id?: string
          tags?: string[]
          url: string
        }
        Update: {
          aspect?: string
          category?: string
          created_at?: string
          id?: string
          tags?: string[]
          url?: string
        }
        Relationships: []
      }
      nexora_credit_ledger: {
        Row: {
          actor_id: string | null
          balance_after: number | null
          balance_before: number | null
          created_at: string
          delta: number
          description: string | null
          entry_type: string | null
          external_ref: string | null
          free_delta: number
          id: string
          idempotency_key: string | null
          kind: string
          metadata: NonNullable<Json>
          operation_id: string | null
          project_id: string | null
          purchased_delta: number
          reason: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          actor_id?: string | null
          balance_after?: number | null
          balance_before?: number | null
          created_at?: string
          delta: number
          description?: string | null
          entry_type?: string | null
          external_ref?: string | null
          free_delta?: number
          id?: string
          idempotency_key?: string | null
          kind: string
          metadata?: NonNullable<Json>
          operation_id?: string | null
          project_id?: string | null
          purchased_delta?: number
          reason?: string | null
          user_id: string
        }
        Update: {
          actor_id?: string | null
          balance_after?: number | null
          balance_before?: number | null
          created_at?: string
          delta?: number
          description?: string | null
          entry_type?: string | null
          external_ref?: string | null
          free_delta?: number
          id?: string
          idempotency_key?: string | null
          kind?: string
          metadata?: NonNullable<Json>
          operation_id?: string | null
          project_id?: string | null
          purchased_delta?: number
          reason?: string | null
          user_id?: string
        }
        Relationships: []
      }
      nexora_credit_packages: {
        Row: {
          active: boolean
          created_at: string
          credits: number
          id: string
          name: string
          price_brl: number
          sort_order: number
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          created_at?: string
          credits: number
          id?: string
          name: string
          price_brl: number
          sort_order?: number
        }
        Update: {
          active?: boolean
          created_at?: string
          credits?: number
          id?: string
          name?: string
          price_brl?: number
          sort_order?: number
        }
        Relationships: []
      }
      nexora_credit_purchases: {
        Row: {
          amount: number
          created_at: string
          credits: number
          id: string
          method: string | null
          mp_payment_id: string | null
          mp_preference_id: string | null
          package_id: string | null
          paid_at: string | null
          status: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          created_at?: string
          credits: number
          id?: string
          method?: string | null
          mp_payment_id?: string | null
          mp_preference_id?: string | null
          package_id?: string | null
          paid_at?: string | null
          status?: string
          user_id: string
        }
        Update: {
          amount?: number
          created_at?: string
          credits?: number
          id?: string
          method?: string | null
          mp_payment_id?: string | null
          mp_preference_id?: string | null
          package_id?: string | null
          paid_at?: string | null
          status?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "nexora_credit_purchases_package_id_fkey"
            columns: ["package_id"]
            isOneToOne: false
            referencedRelation: "nexora_credit_packages"
            referencedColumns: ["id"]
          },
        ]
      }
      nexora_credits: {
        Row: {
          bonus_balance: number
          daily_balance: number
          daily_reset_at: string
          free_cycle_key: string | null
          paid_cycle_key: string | null
          reserved_balance: number
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          bonus_balance?: number
          daily_balance?: number
          daily_reset_at?: string
          free_cycle_key?: string | null
          paid_cycle_key?: string | null
          reserved_balance?: number
          updated_at?: string
          user_id: string
        }
        Update: {
          bonus_balance?: number
          daily_balance?: number
          daily_reset_at?: string
          free_cycle_key?: string | null
          paid_cycle_key?: string | null
          reserved_balance?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      nexora_design_component_versions: {
        Row: {
          component_id: string
          created_at: string
          css: string | null
          html: string
          id: string
          improvement_notes: string | null
          ranking_score_at: number | null
          version_number: number
        }
        ComputedFields: never
        Insert: {
          component_id: string
          created_at?: string
          css?: string | null
          html: string
          id?: string
          improvement_notes?: string | null
          ranking_score_at?: number | null
          version_number: number
        }
        Update: {
          component_id?: string
          created_at?: string
          css?: string | null
          html?: string
          id?: string
          improvement_notes?: string | null
          ranking_score_at?: number | null
          version_number?: number
        }
        Relationships: [
          {
            foreignKeyName: "nexora_design_component_versions_component_id_fkey"
            columns: ["component_id"]
            isOneToOne: false
            referencedRelation: "nexora_design_components"
            referencedColumns: ["id"]
          },
        ]
      }
      nexora_design_components: {
        Row: {
          animation_class: string | null
          category: string
          created_at: string
          css: string | null
          description: string | null
          html: string
          id: string
          name: string
          niche: string | null
          preview_image_url: string | null
          priority: number
          ranking_score: number | null
          score_conversion: number
          score_design: number
          score_performance: number
          score_responsive: number
          score_usability: number
          slug: string
          status: string
          tags: string[]
          updated_at: string
          usage_count: number
          variant: string | null
        }
        ComputedFields: never
        Insert: {
          animation_class?: string | null
          category: string
          created_at?: string
          css?: string | null
          description?: string | null
          html: string
          id?: string
          name: string
          niche?: string | null
          preview_image_url?: string | null
          priority?: number
          ranking_score?: never
          score_conversion?: number
          score_design?: number
          score_performance?: number
          score_responsive?: number
          score_usability?: number
          slug: string
          status?: string
          tags?: string[]
          updated_at?: string
          usage_count?: number
          variant?: string | null
        }
        Update: {
          animation_class?: string | null
          category?: string
          created_at?: string
          css?: string | null
          description?: string | null
          html?: string
          id?: string
          name?: string
          niche?: string | null
          preview_image_url?: string | null
          priority?: number
          ranking_score?: never
          score_conversion?: number
          score_design?: number
          score_performance?: number
          score_responsive?: number
          score_usability?: number
          slug?: string
          status?: string
          tags?: string[]
          updated_at?: string
          usage_count?: number
          variant?: string | null
        }
        Relationships: []
      }
      nexora_design_references: {
        Row: {
          category: string | null
          created_at: string
          id: string
          niche: string | null
          notes: string | null
          quality_score: number
          screenshot_url: string | null
          tags: string[]
          title: string
          updated_at: string
          url: string
        }
        ComputedFields: never
        Insert: {
          category?: string | null
          created_at?: string
          id?: string
          niche?: string | null
          notes?: string | null
          quality_score?: number
          screenshot_url?: string | null
          tags?: string[]
          title: string
          updated_at?: string
          url: string
        }
        Update: {
          category?: string | null
          created_at?: string
          id?: string
          niche?: string | null
          notes?: string | null
          quality_score?: number
          screenshot_url?: string | null
          tags?: string[]
          title?: string
          updated_at?: string
          url?: string
        }
        Relationships: []
      }
      nexora_design_system_official: {
        Row: {
          archetype: string
          created_at: string
          id: string
          is_active: boolean
          label: string
          priority: number
          reference_image_url: string | null
          tokens: NonNullable<Json>
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          archetype: string
          created_at?: string
          id?: string
          is_active?: boolean
          label: string
          priority?: number
          reference_image_url?: string | null
          tokens: NonNullable<Json>
          updated_at?: string
        }
        Update: {
          archetype?: string
          created_at?: string
          id?: string
          is_active?: boolean
          label?: string
          priority?: number
          reference_image_url?: string | null
          tokens?: NonNullable<Json>
          updated_at?: string
        }
        Relationships: []
      }
      nexora_design_usage: {
        Row: {
          component_id: string
          created_at: string
          id: string
          outcome: string | null
          project_id: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          component_id: string
          created_at?: string
          id?: string
          outcome?: string | null
          project_id?: string | null
          user_id: string
        }
        Update: {
          component_id?: string
          created_at?: string
          id?: string
          outcome?: string | null
          project_id?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "nexora_design_usage_component_id_fkey"
            columns: ["component_id"]
            isOneToOne: false
            referencedRelation: "nexora_design_components"
            referencedColumns: ["id"]
          },
        ]
      }
      nexora_document_assets: {
        Row: {
          created_at: string
          description: string | null
          document_id: string
          id: string
          kind: string
          license: string | null
          source: string
          title: string | null
          url: string | null
          used_in: NonNullable<Json>
          user_id: string
          version: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description?: string | null
          document_id: string
          id?: string
          kind: string
          license?: string | null
          source: string
          title?: string | null
          url?: string | null
          used_in?: NonNullable<Json>
          user_id: string
          version?: number
        }
        Update: {
          created_at?: string
          description?: string | null
          document_id?: string
          id?: string
          kind?: string
          license?: string | null
          source?: string
          title?: string | null
          url?: string | null
          used_in?: NonNullable<Json>
          user_id?: string
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "nexora_document_assets_document_id_fkey"
            columns: ["document_id"]
            isOneToOne: false
            referencedRelation: "nexora_documents"
            referencedColumns: ["id"]
          },
        ]
      }
      nexora_document_job_events: {
        Row: {
          created_at: string
          id: string
          job_id: string
          level: string
          message: string
          state: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          job_id: string
          level?: string
          message: string
          state: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          job_id?: string
          level?: string
          message?: string
          state?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "nexora_document_job_events_job_id_fkey"
            columns: ["job_id"]
            isOneToOne: false
            referencedRelation: "nexora_document_jobs"
            referencedColumns: ["id"]
          },
        ]
      }
      nexora_document_jobs: {
        Row: {
          attempts: number
          checkpoint: NonNullable<Json>
          created_at: string
          document_id: string
          error: string | null
          id: string
          locked_until: string | null
          progress: number
          state: string
          updated_at: string
          user_id: string
          version: number
        }
        ComputedFields: never
        Insert: {
          attempts?: number
          checkpoint?: NonNullable<Json>
          created_at?: string
          document_id: string
          error?: string | null
          id?: string
          locked_until?: string | null
          progress?: number
          state?: string
          updated_at?: string
          user_id: string
          version: number
        }
        Update: {
          attempts?: number
          checkpoint?: NonNullable<Json>
          created_at?: string
          document_id?: string
          error?: string | null
          id?: string
          locked_until?: string | null
          progress?: number
          state?: string
          updated_at?: string
          user_id?: string
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "nexora_document_jobs_document_id_fkey"
            columns: ["document_id"]
            isOneToOne: false
            referencedRelation: "nexora_documents"
            referencedColumns: ["id"]
          },
        ]
      }
      nexora_document_versions: {
        Row: {
          audit: Json | null
          change_note: string | null
          created_at: string
          document_id: string
          fingerprints: NonNullable<Json>
          id: string
          model: NonNullable<Json>
          page_count: number | null
          pdf_base64: string | null
          user_id: string
          version: number
        }
        ComputedFields: never
        Insert: {
          audit?: Json | null
          change_note?: string | null
          created_at?: string
          document_id: string
          fingerprints?: NonNullable<Json>
          id?: string
          model?: NonNullable<Json>
          page_count?: number | null
          pdf_base64?: string | null
          user_id: string
          version: number
        }
        Update: {
          audit?: Json | null
          change_note?: string | null
          created_at?: string
          document_id?: string
          fingerprints?: NonNullable<Json>
          id?: string
          model?: NonNullable<Json>
          page_count?: number | null
          pdf_base64?: string | null
          user_id?: string
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "nexora_document_versions_document_id_fkey"
            columns: ["document_id"]
            isOneToOne: false
            referencedRelation: "nexora_documents"
            referencedColumns: ["id"]
          },
        ]
      }
      nexora_documents: {
        Row: {
          audience: string | null
          created_at: string
          current_version: number
          id: string
          kind: string
          level: string | null
          request: string
          spec: NonNullable<Json>
          status: string
          title: string
          updated_at: string
          user_id: string
          workspace_id: string | null
        }
        ComputedFields: never
        Insert: {
          audience?: string | null
          created_at?: string
          current_version?: number
          id?: string
          kind?: string
          level?: string | null
          request: string
          spec?: NonNullable<Json>
          status?: string
          title?: string
          updated_at?: string
          user_id: string
          workspace_id?: string | null
        }
        Update: {
          audience?: string | null
          created_at?: string
          current_version?: number
          id?: string
          kind?: string
          level?: string | null
          request?: string
          spec?: NonNullable<Json>
          status?: string
          title?: string
          updated_at?: string
          user_id?: string
          workspace_id?: string | null
        }
        Relationships: []
      }
      nexora_engine_breaker: {
        Row: {
          failures: number
          id: string
          last_error: string | null
          opened_at: string | null
          reopen_at: string | null
          state: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          failures?: number
          id: string
          last_error?: string | null
          opened_at?: string | null
          reopen_at?: string | null
          state?: string
          updated_at?: string
        }
        Update: {
          failures?: number
          id?: string
          last_error?: string | null
          opened_at?: string | null
          reopen_at?: string | null
          state?: string
          updated_at?: string
        }
        Relationships: []
      }
      nexora_engine_runs: {
        Row: {
          architecture: Json | null
          assets: Json | null
          briefing: Json | null
          composition: Json | null
          copy_brief: Json | null
          created_at: string
          design_tokens: Json | null
          engine_version: string
          fingerprint_hash: string
          fingerprint_tokens: NonNullable<Json>
          id: string
          niche: string
          project_id: string | null
          qa: Json | null
          recompose_attempts: number
          repairs: Json | null
          score: Json | null
          similarity: number
          stages: Json | null
          strategy: Json | null
        }
        ComputedFields: never
        Insert: {
          architecture?: Json | null
          assets?: Json | null
          briefing?: Json | null
          composition?: Json | null
          copy_brief?: Json | null
          created_at?: string
          design_tokens?: Json | null
          engine_version?: string
          fingerprint_hash?: string
          fingerprint_tokens?: NonNullable<Json>
          id?: string
          niche?: string
          project_id?: string | null
          qa?: Json | null
          recompose_attempts?: number
          repairs?: Json | null
          score?: Json | null
          similarity?: number
          stages?: Json | null
          strategy?: Json | null
        }
        Update: {
          architecture?: Json | null
          assets?: Json | null
          briefing?: Json | null
          composition?: Json | null
          copy_brief?: Json | null
          created_at?: string
          design_tokens?: Json | null
          engine_version?: string
          fingerprint_hash?: string
          fingerprint_tokens?: NonNullable<Json>
          id?: string
          niche?: string
          project_id?: string | null
          qa?: Json | null
          recompose_attempts?: number
          repairs?: Json | null
          score?: Json | null
          similarity?: number
          stages?: Json | null
          strategy?: Json | null
        }
        Relationships: []
      }
      nexora_health_backups: {
        Row: {
          admin_id: string
          created_at: string
          error_id: string | null
          id: string
          note: string | null
          restored_at: string | null
          scope: string
          snapshot: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          admin_id: string
          created_at?: string
          error_id?: string | null
          id?: string
          note?: string | null
          restored_at?: string | null
          scope: string
          snapshot: NonNullable<Json>
        }
        Update: {
          admin_id?: string
          created_at?: string
          error_id?: string | null
          id?: string
          note?: string | null
          restored_at?: string | null
          scope?: string
          snapshot?: NonNullable<Json>
        }
        Relationships: [
          {
            foreignKeyName: "nexora_health_backups_error_id_fkey"
            columns: ["error_id"]
            isOneToOne: false
            referencedRelation: "nexora_health_errors"
            referencedColumns: ["id"]
          },
        ]
      }
      nexora_health_errors: {
        Row: {
          auto_fixable: boolean
          created_at: string
          details: Json | null
          file_path: string | null
          function_name: string | null
          id: string
          impact: string | null
          message: string | null
          module_key: string | null
          occurred_at: string
          occurrences: number
          resolved_at: string | null
          resolved_by: string | null
          severity: string
          stack: string | null
          status: string
          suggested_cause: string | null
          suggested_fix: string | null
          title: string
          type: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          auto_fixable?: boolean
          created_at?: string
          details?: Json | null
          file_path?: string | null
          function_name?: string | null
          id?: string
          impact?: string | null
          message?: string | null
          module_key?: string | null
          occurred_at?: string
          occurrences?: number
          resolved_at?: string | null
          resolved_by?: string | null
          severity: string
          stack?: string | null
          status?: string
          suggested_cause?: string | null
          suggested_fix?: string | null
          title: string
          type: string
          updated_at?: string
        }
        Update: {
          auto_fixable?: boolean
          created_at?: string
          details?: Json | null
          file_path?: string | null
          function_name?: string | null
          id?: string
          impact?: string | null
          message?: string | null
          module_key?: string | null
          occurred_at?: string
          occurrences?: number
          resolved_at?: string | null
          resolved_by?: string | null
          severity?: string
          stack?: string | null
          status?: string
          suggested_cause?: string | null
          suggested_fix?: string | null
          title?: string
          type?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "nexora_health_errors_module_key_fkey"
            columns: ["module_key"]
            isOneToOne: false
            referencedRelation: "nexora_health_modules"
            referencedColumns: ["key"]
          },
        ]
      }
      nexora_health_fix_log: {
        Row: {
          action: string
          admin_id: string
          backup_id: string | null
          created_at: string
          details: Json | null
          error_id: string | null
          id: string
          module_key: string | null
          result: string
          tests: Json | null
        }
        ComputedFields: never
        Insert: {
          action: string
          admin_id: string
          backup_id?: string | null
          created_at?: string
          details?: Json | null
          error_id?: string | null
          id?: string
          module_key?: string | null
          result: string
          tests?: Json | null
        }
        Update: {
          action?: string
          admin_id?: string
          backup_id?: string | null
          created_at?: string
          details?: Json | null
          error_id?: string | null
          id?: string
          module_key?: string | null
          result?: string
          tests?: Json | null
        }
        Relationships: [
          {
            foreignKeyName: "nexora_health_fix_log_backup_id_fkey"
            columns: ["backup_id"]
            isOneToOne: false
            referencedRelation: "nexora_health_backups"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "nexora_health_fix_log_error_id_fkey"
            columns: ["error_id"]
            isOneToOne: false
            referencedRelation: "nexora_health_errors"
            referencedColumns: ["id"]
          },
        ]
      }
      nexora_health_modules: {
        Row: {
          category: string
          created_at: string
          details: Json | null
          key: string
          last_check_at: string | null
          latency_ms: number | null
          name: string
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          category?: string
          created_at?: string
          details?: Json | null
          key: string
          last_check_at?: string | null
          latency_ms?: number | null
          name: string
          status?: string
          updated_at?: string
        }
        Update: {
          category?: string
          created_at?: string
          details?: Json | null
          key?: string
          last_check_at?: string | null
          latency_ms?: number | null
          name?: string
          status?: string
          updated_at?: string
        }
        Relationships: []
      }
      nexora_job_queue: {
        Row: {
          attempts: number | null
          created_at: string | null
          id: string
          payload: Json | null
          project_id: string | null
          status: string | null
          task_type: string | null
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          attempts?: number | null
          created_at?: string | null
          id?: string
          payload?: Json | null
          project_id?: string | null
          status?: string | null
          task_type?: string | null
          updated_at?: string | null
        }
        Update: {
          attempts?: number | null
          created_at?: string | null
          id?: string
          payload?: Json | null
          project_id?: string | null
          status?: string | null
          task_type?: string | null
          updated_at?: string | null
        }
        Relationships: []
      }
      nexora_learning_events: {
        Row: {
          brain_name: string
          cost: number | null
          created_at: string
          event_type: string
          final_score: number | null
          flow: string
          id: string
          issue_codes: string[]
          metadata: NonNullable<Json>
          model: string | null
          quality_score: number | null
          reward_score: number
          semantic_score: number | null
        }
        ComputedFields: never
        Insert: {
          brain_name: string
          cost?: number | null
          created_at?: string
          event_type: string
          final_score?: number | null
          flow: string
          id?: string
          issue_codes?: string[]
          metadata?: NonNullable<Json>
          model?: string | null
          quality_score?: number | null
          reward_score?: number
          semantic_score?: number | null
        }
        Update: {
          brain_name?: string
          cost?: number | null
          created_at?: string
          event_type?: string
          final_score?: number | null
          flow?: string
          id?: string
          issue_codes?: string[]
          metadata?: NonNullable<Json>
          model?: string | null
          quality_score?: number | null
          reward_score?: number
          semantic_score?: number | null
        }
        Relationships: []
      }
      nexora_media_bank: {
        Row: {
          created_at: string
          description: string
          height: number | null
          id: string
          niche: string
          photographer: string | null
          source: string
          tags: string[]
          url: string
          width: number | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description?: string
          height?: number | null
          id?: string
          niche: string
          photographer?: string | null
          source?: string
          tags?: string[]
          url: string
          width?: number | null
        }
        Update: {
          created_at?: string
          description?: string
          height?: number | null
          id?: string
          niche?: string
          photographer?: string | null
          source?: string
          tags?: string[]
          url?: string
          width?: number | null
        }
        Relationships: []
      }
      nexora_pipeline_executions: {
        Row: {
          category: string | null
          created_at: string
          duration_ms: number
          error_code: string | null
          first_pass_status: string | null
          id: string
          intent: string | null
          library_version: string | null
          niche: string | null
          pipeline_version: string | null
          prompt: string | null
          reasons: NonNullable<Json>
          repair_stages: string[]
          repaired: boolean
          stage_timings: NonNullable<Json>
          status: string
          ui_version: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          category?: string | null
          created_at?: string
          duration_ms?: number
          error_code?: string | null
          first_pass_status?: string | null
          id?: string
          intent?: string | null
          library_version?: string | null
          niche?: string | null
          pipeline_version?: string | null
          prompt?: string | null
          reasons?: NonNullable<Json>
          repair_stages?: string[]
          repaired?: boolean
          stage_timings?: NonNullable<Json>
          status: string
          ui_version?: string | null
          user_id?: string | null
        }
        Update: {
          category?: string | null
          created_at?: string
          duration_ms?: number
          error_code?: string | null
          first_pass_status?: string | null
          id?: string
          intent?: string | null
          library_version?: string | null
          niche?: string | null
          pipeline_version?: string | null
          prompt?: string | null
          reasons?: NonNullable<Json>
          repair_stages?: string[]
          repaired?: boolean
          stage_timings?: NonNullable<Json>
          status?: string
          ui_version?: string | null
          user_id?: string | null
        }
        Relationships: []
      }
      nexora_presentation_assets: {
        Row: {
          author: string | null
          created_at: string
          id: string
          license: string | null
          presentation_id: string
          slide_id: string | null
          source_url: string
          title: string
          url: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          author?: string | null
          created_at?: string
          id?: string
          license?: string | null
          presentation_id: string
          slide_id?: string | null
          source_url: string
          title: string
          url: string
          user_id: string
        }
        Update: {
          author?: string | null
          created_at?: string
          id?: string
          license?: string | null
          presentation_id?: string
          slide_id?: string | null
          source_url?: string
          title?: string
          url?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "nexora_presentation_assets_presentation_id_fkey"
            columns: ["presentation_id"]
            isOneToOne: false
            referencedRelation: "nexora_presentations"
            referencedColumns: ["id"]
          },
        ]
      }
      nexora_presentation_job_events: {
        Row: {
          created_at: string
          id: string
          job_id: string
          level: string
          message: string
          state: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          job_id: string
          level?: string
          message: string
          state: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          job_id?: string
          level?: string
          message?: string
          state?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "nexora_presentation_job_events_job_id_fkey"
            columns: ["job_id"]
            isOneToOne: false
            referencedRelation: "nexora_presentation_jobs"
            referencedColumns: ["id"]
          },
        ]
      }
      nexora_presentation_jobs: {
        Row: {
          attempts: number
          checkpoint: NonNullable<Json>
          created_at: string
          error: string | null
          id: string
          locked_until: string | null
          presentation_id: string
          progress: number
          state: string
          updated_at: string
          user_id: string
          version: number
        }
        ComputedFields: never
        Insert: {
          attempts?: number
          checkpoint?: NonNullable<Json>
          created_at?: string
          error?: string | null
          id?: string
          locked_until?: string | null
          presentation_id: string
          progress?: number
          state?: string
          updated_at?: string
          user_id: string
          version: number
        }
        Update: {
          attempts?: number
          checkpoint?: NonNullable<Json>
          created_at?: string
          error?: string | null
          id?: string
          locked_until?: string | null
          presentation_id?: string
          progress?: number
          state?: string
          updated_at?: string
          user_id?: string
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "nexora_presentation_jobs_presentation_id_fkey"
            columns: ["presentation_id"]
            isOneToOne: false
            referencedRelation: "nexora_presentations"
            referencedColumns: ["id"]
          },
        ]
      }
      nexora_presentation_versions: {
        Row: {
          audit: NonNullable<Json>
          change_note: string
          created_at: string
          id: string
          images_base64: string | null
          model: NonNullable<Json>
          pdf_base64: string | null
          pptx_base64: string | null
          presentation_id: string
          user_id: string
          version: number
        }
        ComputedFields: never
        Insert: {
          audit?: NonNullable<Json>
          change_note?: string
          created_at?: string
          id?: string
          images_base64?: string | null
          model?: NonNullable<Json>
          pdf_base64?: string | null
          pptx_base64?: string | null
          presentation_id: string
          user_id: string
          version: number
        }
        Update: {
          audit?: NonNullable<Json>
          change_note?: string
          created_at?: string
          id?: string
          images_base64?: string | null
          model?: NonNullable<Json>
          pdf_base64?: string | null
          pptx_base64?: string | null
          presentation_id?: string
          user_id?: string
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "nexora_presentation_versions_presentation_id_fkey"
            columns: ["presentation_id"]
            isOneToOne: false
            referencedRelation: "nexora_presentations"
            referencedColumns: ["id"]
          },
        ]
      }
      nexora_presentations: {
        Row: {
          aspect_ratio: string
          conversation_id: string | null
          created_at: string
          current_version: number
          id: string
          request: string
          status: string
          title: string
          updated_at: string
          user_id: string
          workspace_id: string | null
        }
        ComputedFields: never
        Insert: {
          aspect_ratio?: string
          conversation_id?: string | null
          created_at?: string
          current_version?: number
          id?: string
          request: string
          status?: string
          title: string
          updated_at?: string
          user_id: string
          workspace_id?: string | null
        }
        Update: {
          aspect_ratio?: string
          conversation_id?: string | null
          created_at?: string
          current_version?: number
          id?: string
          request?: string
          status?: string
          title?: string
          updated_at?: string
          user_id?: string
          workspace_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "nexora_presentations_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "assistant_conversations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "nexora_presentations_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "nx_workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      nexora_prompt_candidates: {
        Row: {
          base_version: number | null
          brain: string
          candidate_prompt: string
          created_at: string
          estimated_gain: number
          flow: string
          id: string
          meta: NonNullable<Json>
          risk_score: number
          simulation_score: number
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          base_version?: number | null
          brain: string
          candidate_prompt: string
          created_at?: string
          estimated_gain?: number
          flow: string
          id?: string
          meta?: NonNullable<Json>
          risk_score?: number
          simulation_score?: number
          status?: string
          updated_at?: string
        }
        Update: {
          base_version?: number | null
          brain?: string
          candidate_prompt?: string
          created_at?: string
          estimated_gain?: number
          flow?: string
          id?: string
          meta?: NonNullable<Json>
          risk_score?: number
          simulation_score?: number
          status?: string
          updated_at?: string
        }
        Relationships: []
      }
      nexora_prompt_experiments: {
        Row: {
          brain: string
          control_version: number
          created_at: string
          experiment_name: string
          finished_at: string | null
          flow: string
          id: string
          meta: NonNullable<Json>
          started_at: string | null
          status: string
          traffic_percentage: number
          updated_at: string
          variant_version: number
          winner_version: number | null
        }
        ComputedFields: never
        Insert: {
          brain: string
          control_version: number
          created_at?: string
          experiment_name: string
          finished_at?: string | null
          flow: string
          id?: string
          meta?: NonNullable<Json>
          started_at?: string | null
          status?: string
          traffic_percentage?: number
          updated_at?: string
          variant_version: number
          winner_version?: number | null
        }
        Update: {
          brain?: string
          control_version?: number
          created_at?: string
          experiment_name?: string
          finished_at?: string | null
          flow?: string
          id?: string
          meta?: NonNullable<Json>
          started_at?: string | null
          status?: string
          traffic_percentage?: number
          updated_at?: string
          variant_version?: number
          winner_version?: number | null
        }
        Relationships: []
      }
      nexora_prompt_improvements: {
        Row: {
          brain: string
          created_at: string
          current_version: string | null
          evidence: NonNullable<Json>
          expected_gain: number | null
          flow: string
          id: string
          status: string
          suggestion: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          brain: string
          created_at?: string
          current_version?: string | null
          evidence?: NonNullable<Json>
          expected_gain?: number | null
          flow: string
          id?: string
          status?: string
          suggestion: string
          updated_at?: string
        }
        Update: {
          brain?: string
          created_at?: string
          current_version?: string | null
          evidence?: NonNullable<Json>
          expected_gain?: number | null
          flow?: string
          id?: string
          status?: string
          suggestion?: string
          updated_at?: string
        }
        Relationships: []
      }
      nexora_prompt_versions: {
        Row: {
          brain: string
          created_at: string
          flow: string
          id: string
          meta: NonNullable<Json>
          prompt_hash: string
          quality_score_after: number | null
          quality_score_before: number | null
          version: number
        }
        ComputedFields: never
        Insert: {
          brain: string
          created_at?: string
          flow: string
          id?: string
          meta?: NonNullable<Json>
          prompt_hash: string
          quality_score_after?: number | null
          quality_score_before?: number | null
          version?: number
        }
        Update: {
          brain?: string
          created_at?: string
          flow?: string
          id?: string
          meta?: NonNullable<Json>
          prompt_hash?: string
          quality_score_after?: number | null
          quality_score_before?: number | null
          version?: number
        }
        Relationships: []
      }
      nexora_public_api_calls: {
        Row: {
          created_at: string
          credits_used: number
          endpoint: string
          error: string | null
          id: string
          ip: string | null
          key_id: string
          latency_ms: number | null
          method: string
          status_code: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          credits_used?: number
          endpoint: string
          error?: string | null
          id?: string
          ip?: string | null
          key_id: string
          latency_ms?: number | null
          method: string
          status_code: number
          user_id: string
        }
        Update: {
          created_at?: string
          credits_used?: number
          endpoint?: string
          error?: string | null
          id?: string
          ip?: string | null
          key_id?: string
          latency_ms?: number | null
          method?: string
          status_code?: number
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "nexora_public_api_calls_key_id_fkey"
            columns: ["key_id"]
            isOneToOne: false
            referencedRelation: "nexora_public_api_keys"
            referencedColumns: ["id"]
          },
        ]
      }
      nexora_public_api_keys: {
        Row: {
          created_at: string
          expires_at: string | null
          id: string
          key_hash: string
          key_prefix: string
          last_used_at: string | null
          last4: string
          name: string
          plan: string
          rate_limit_per_min: number
          status: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          expires_at?: string | null
          id?: string
          key_hash: string
          key_prefix: string
          last_used_at?: string | null
          last4: string
          name: string
          plan?: string
          rate_limit_per_min?: number
          status?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          expires_at?: string | null
          id?: string
          key_hash?: string
          key_prefix?: string
          last_used_at?: string | null
          last4?: string
          name?: string
          plan?: string
          rate_limit_per_min?: number
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      nexora_quality_benchmarks: {
        Row: {
          actual_quality: number
          created_at: string
          expected_quality: number
          flow: string
          id: string
          input: NonNullable<Json>
          meta: NonNullable<Json>
          passed: boolean
          test_name: string
        }
        ComputedFields: never
        Insert: {
          actual_quality?: number
          created_at?: string
          expected_quality?: number
          flow: string
          id?: string
          input?: NonNullable<Json>
          meta?: NonNullable<Json>
          passed?: boolean
          test_name: string
        }
        Update: {
          actual_quality?: number
          created_at?: string
          expected_quality?: number
          flow?: string
          id?: string
          input?: NonNullable<Json>
          meta?: NonNullable<Json>
          passed?: boolean
          test_name?: string
        }
        Relationships: []
      }
      nexora_quality_intelligence: {
        Row: {
          approval_rate: number | null
          approved_count: number
          average_attempts: number | null
          average_duration_ms: number | null
          average_final_score: number | null
          average_score: number | null
          average_semantic_score: number | null
          brain: string | null
          common_issues: NonNullable<Json>
          created_at: string
          failed_count: number
          fallback_count: number
          flow: string
          id: string
          last_analysis_at: string | null
          model_performance: NonNullable<Json>
          total_generations: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          approval_rate?: number | null
          approved_count?: number
          average_attempts?: number | null
          average_duration_ms?: number | null
          average_final_score?: number | null
          average_score?: number | null
          average_semantic_score?: number | null
          brain?: string | null
          common_issues?: NonNullable<Json>
          created_at?: string
          failed_count?: number
          fallback_count?: number
          flow: string
          id?: string
          last_analysis_at?: string | null
          model_performance?: NonNullable<Json>
          total_generations?: number
          updated_at?: string
        }
        Update: {
          approval_rate?: number | null
          approved_count?: number
          average_attempts?: number | null
          average_duration_ms?: number | null
          average_final_score?: number | null
          average_score?: number | null
          average_semantic_score?: number | null
          brain?: string | null
          common_issues?: NonNullable<Json>
          created_at?: string
          failed_count?: number
          fallback_count?: number
          flow?: string
          id?: string
          last_analysis_at?: string | null
          model_performance?: NonNullable<Json>
          total_generations?: number
          updated_at?: string
        }
        Relationships: []
      }
      nexora_quality_logs: {
        Row: {
          attempts: number
          brain: string | null
          configured_semantic_weight: number | null
          configured_structural_weight: number | null
          created_at: string
          duration_ms: number
          effective_semantic_weight: number | null
          effective_structural_weight: number | null
          final_score: number | null
          flow: string
          id: string
          issues: NonNullable<Json>
          meta: NonNullable<Json>
          passed: boolean
          project_id: string | null
          quality_status: string | null
          score: number
          semantic_analysis: NonNullable<Json>
          semantic_execution_reason: string | null
          semantic_score: number | null
          semantic_weight: number | null
          structural_weight: number | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          attempts?: number
          brain?: string | null
          configured_semantic_weight?: number | null
          configured_structural_weight?: number | null
          created_at?: string
          duration_ms?: number
          effective_semantic_weight?: number | null
          effective_structural_weight?: number | null
          final_score?: number | null
          flow: string
          id?: string
          issues?: NonNullable<Json>
          meta?: NonNullable<Json>
          passed?: boolean
          project_id?: string | null
          quality_status?: string | null
          score?: number
          semantic_analysis?: NonNullable<Json>
          semantic_execution_reason?: string | null
          semantic_score?: number | null
          semantic_weight?: number | null
          structural_weight?: number | null
          user_id: string
        }
        Update: {
          attempts?: number
          brain?: string | null
          configured_semantic_weight?: number | null
          configured_structural_weight?: number | null
          created_at?: string
          duration_ms?: number
          effective_semantic_weight?: number | null
          effective_structural_weight?: number | null
          final_score?: number | null
          flow?: string
          id?: string
          issues?: NonNullable<Json>
          meta?: NonNullable<Json>
          passed?: boolean
          project_id?: string | null
          quality_status?: string | null
          score?: number
          semantic_analysis?: NonNullable<Json>
          semantic_execution_reason?: string | null
          semantic_score?: number | null
          semantic_weight?: number | null
          structural_weight?: number | null
          user_id?: string
        }
        Relationships: []
      }
      nexora_quality_recommendations: {
        Row: {
          applied_at: string | null
          brain: string
          created_at: string
          flow: string
          frequency: number
          id: string
          impact: number
          issue_code: string
          meta: NonNullable<Json>
          recommendation: string
          source: string
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          applied_at?: string | null
          brain: string
          created_at?: string
          flow: string
          frequency?: number
          id?: string
          impact?: number
          issue_code: string
          meta?: NonNullable<Json>
          recommendation: string
          source?: string
          status?: string
          updated_at?: string
        }
        Update: {
          applied_at?: string | null
          brain?: string
          created_at?: string
          flow?: string
          frequency?: number
          id?: string
          impact?: number
          issue_code?: string
          meta?: NonNullable<Json>
          recommendation?: string
          source?: string
          status?: string
          updated_at?: string
        }
        Relationships: []
      }
      nexora_quality_tests: {
        Row: {
          created_at: string
          expected_rules: NonNullable<Json>
          flow: string
          id: string
          input: NonNullable<Json>
          last_score: number | null
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          expected_rules?: NonNullable<Json>
          flow: string
          id?: string
          input?: NonNullable<Json>
          last_score?: number | null
          status?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          expected_rules?: NonNullable<Json>
          flow?: string
          id?: string
          input?: NonNullable<Json>
          last_score?: number | null
          status?: string
          updated_at?: string
        }
        Relationships: []
      }
      nexora_rate_limits: {
        Row: {
          bucket: string
          id: string
          request_count: number
          subject: string
          updated_at: string
          window_started_at: string
        }
        ComputedFields: never
        Insert: {
          bucket: string
          id?: string
          request_count?: number
          subject: string
          updated_at?: string
          window_started_at?: string
        }
        Update: {
          bucket?: string
          id?: string
          request_count?: number
          subject?: string
          updated_at?: string
          window_started_at?: string
        }
        Relationships: []
      }
      nexora_revenue_events: {
        Row: {
          amount: number
          created_at: string
          currency: string
          external_id: string
          gateway: string
          id: string
          kind: string
          paid_at: string
          status: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          amount: number
          created_at?: string
          currency?: string
          external_id: string
          gateway?: string
          id?: string
          kind?: string
          paid_at?: string
          status?: string
          user_id?: string | null
        }
        Update: {
          amount?: number
          created_at?: string
          currency?: string
          external_id?: string
          gateway?: string
          id?: string
          kind?: string
          paid_at?: string
          status?: string
          user_id?: string | null
        }
        Relationships: []
      }
      nexora_rule_violations: {
        Row: {
          action: string | null
          actor_id: string | null
          category: string
          created_at: string
          excerpt: string | null
          id: string
          matched_keyword: string | null
          rule_id: string | null
          scope: string
        }
        ComputedFields: never
        Insert: {
          action?: string | null
          actor_id?: string | null
          category: string
          created_at?: string
          excerpt?: string | null
          id?: string
          matched_keyword?: string | null
          rule_id?: string | null
          scope: string
        }
        Update: {
          action?: string | null
          actor_id?: string | null
          category?: string
          created_at?: string
          excerpt?: string | null
          id?: string
          matched_keyword?: string | null
          rule_id?: string | null
          scope?: string
        }
        Relationships: [
          {
            foreignKeyName: "nexora_rule_violations_rule_id_fkey"
            columns: ["rule_id"]
            isOneToOne: false
            referencedRelation: "nexora_brain_rules"
            referencedColumns: ["id"]
          },
        ]
      }
      nexora_site_visits: {
        Row: {
          converted_user_id: string | null
          created_at: string
          first_seen_at: string
          id: string
          last_seen_at: string
          updated_at: string
          visitor_id: string
          visits: number
        }
        ComputedFields: never
        Insert: {
          converted_user_id?: string | null
          created_at?: string
          first_seen_at?: string
          id?: string
          last_seen_at?: string
          updated_at?: string
          visitor_id: string
          visits?: number
        }
        Update: {
          converted_user_id?: string | null
          created_at?: string
          first_seen_at?: string
          id?: string
          last_seen_at?: string
          updated_at?: string
          visitor_id?: string
          visits?: number
        }
        Relationships: []
      }
      nexora_skills: {
        Row: {
          created_at: string
          dependencies: NonNullable<Json>
          description: string | null
          id: string
          manifest: NonNullable<Json>
          name: string
          organization_id: string | null
          permissions: string[]
          source: string
          source_url: string | null
          status: string
          tools: NonNullable<Json>
          updated_at: string
          user_id: string
          validation: NonNullable<Json>
          version: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          dependencies?: NonNullable<Json>
          description?: string | null
          id?: string
          manifest?: NonNullable<Json>
          name: string
          organization_id?: string | null
          permissions?: string[]
          source?: string
          source_url?: string | null
          status?: string
          tools?: NonNullable<Json>
          updated_at?: string
          user_id: string
          validation?: NonNullable<Json>
          version?: string
        }
        Update: {
          created_at?: string
          dependencies?: NonNullable<Json>
          description?: string | null
          id?: string
          manifest?: NonNullable<Json>
          name?: string
          organization_id?: string | null
          permissions?: string[]
          source?: string
          source_url?: string | null
          status?: string
          tools?: NonNullable<Json>
          updated_at?: string
          user_id?: string
          validation?: NonNullable<Json>
          version?: string
        }
        Relationships: []
      }
      nexora_visual_intent: {
        Row: {
          composition: string | null
          created_at: string
          fidelity_score: number | null
          fingerprint_hash: string
          id: string
          niche: string | null
          opening: string | null
          plan: Json | null
          project_id: string | null
          reasoning: Json | null
          recomposed: boolean
          specificity: number | null
          tokens: NonNullable<Json>
          traceability: Json | null
          user_id: string
          version_id: string | null
        }
        ComputedFields: never
        Insert: {
          composition?: string | null
          created_at?: string
          fidelity_score?: number | null
          fingerprint_hash: string
          id?: string
          niche?: string | null
          opening?: string | null
          plan?: Json | null
          project_id?: string | null
          reasoning?: Json | null
          recomposed?: boolean
          specificity?: number | null
          tokens?: NonNullable<Json>
          traceability?: Json | null
          user_id: string
          version_id?: string | null
        }
        Update: {
          composition?: string | null
          created_at?: string
          fidelity_score?: number | null
          fingerprint_hash?: string
          id?: string
          niche?: string | null
          opening?: string | null
          plan?: Json | null
          project_id?: string | null
          reasoning?: Json | null
          recomposed?: boolean
          specificity?: number | null
          tokens?: NonNullable<Json>
          traceability?: Json | null
          user_id?: string
          version_id?: string | null
        }
        Relationships: []
      }
      nexora_visual_references: {
        Row: {
          analysis: NonNullable<Json>
          category: string
          created_at: string
          device: string
          diversity_hash: string | null
          id: string
          image_url: string
          last_used_at: string | null
          niche: string | null
          palette: string[]
          quality_score: number
          source: string
          status: string
          storage_path: string | null
          tags: string[]
          updated_at: string
          usage_count: number
        }
        ComputedFields: never
        Insert: {
          analysis?: NonNullable<Json>
          category?: string
          created_at?: string
          device?: string
          diversity_hash?: string | null
          id?: string
          image_url: string
          last_used_at?: string | null
          niche?: string | null
          palette?: string[]
          quality_score?: number
          source?: string
          status?: string
          storage_path?: string | null
          tags?: string[]
          updated_at?: string
          usage_count?: number
        }
        Update: {
          analysis?: NonNullable<Json>
          category?: string
          created_at?: string
          device?: string
          diversity_hash?: string | null
          id?: string
          image_url?: string
          last_used_at?: string | null
          niche?: string | null
          palette?: string[]
          quality_score?: number
          source?: string
          status?: string
          storage_path?: string | null
          tags?: string[]
          updated_at?: string
          usage_count?: number
        }
        Relationships: []
      }
      nf_categories: {
        Row: {
          created_at: string
          id: string
          name: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          name: string
          user_id?: string
        }
        Update: {
          created_at?: string
          id?: string
          name?: string
          user_id?: string
        }
        Relationships: []
      }
      nf_pdf_reports: {
        Row: {
          category_summary: NonNullable<Json>
          created_at: string
          file_name: string
          file_path: string
          found_count: number
          id: string
          imported_count: number
          total_expense: number
          total_income: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          category_summary?: NonNullable<Json>
          created_at?: string
          file_name: string
          file_path: string
          found_count?: number
          id?: string
          imported_count?: number
          total_expense?: number
          total_income?: number
          user_id?: string
        }
        Update: {
          category_summary?: NonNullable<Json>
          created_at?: string
          file_name?: string
          file_path?: string
          found_count?: number
          id?: string
          imported_count?: number
          total_expense?: number
          total_income?: number
          user_id?: string
        }
        Relationships: []
      }
      nf_settings: {
        Row: {
          currency: string
          display_name: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          currency?: string
          display_name?: string | null
          updated_at?: string
          user_id?: string
        }
        Update: {
          currency?: string
          display_name?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      nf_transactions: {
        Row: {
          amount: number
          category: string
          created_at: string
          description: string | null
          id: string
          kind: string
          occurred_on: string
          report_id: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          category?: string
          created_at?: string
          description?: string | null
          id?: string
          kind: string
          occurred_on?: string
          report_id?: string | null
          user_id?: string
        }
        Update: {
          amount?: number
          category?: string
          created_at?: string
          description?: string | null
          id?: string
          kind?: string
          occurred_on?: string
          report_id?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "nf_transactions_report_id_fkey"
            columns: ["report_id"]
            isOneToOne: false
            referencedRelation: "nf_pdf_reports"
            referencedColumns: ["id"]
          },
        ]
      }
      nt_evaluations: {
        Row: {
          created_at: string
          feedback: string
          id: string
          user_id: string
          weight_kg: number | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          feedback: string
          id?: string
          user_id: string
          weight_kg?: number | null
        }
        Update: {
          created_at?: string
          feedback?: string
          id?: string
          user_id?: string
          weight_kg?: number | null
        }
        Relationships: []
      }
      nt_payments: {
        Row: {
          amount: number
          created_at: string
          id: string
          provider_ref: string | null
          status: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          amount?: number
          created_at?: string
          id?: string
          provider_ref?: string | null
          status?: string
          user_id: string
        }
        Update: {
          amount?: number
          created_at?: string
          id?: string
          provider_ref?: string | null
          status?: string
          user_id?: string
        }
        Relationships: []
      }
      nt_profiles: {
        Row: {
          age: number
          created_at: string
          days_per_week: number
          goal: string
          height_cm: number
          intensity: string
          level: string
          premium: boolean
          premium_at: string | null
          sex: string
          trains: boolean
          updated_at: string
          user_id: string
          weight_kg: number
        }
        ComputedFields: never
        Insert: {
          age: number
          created_at?: string
          days_per_week?: number
          goal?: string
          height_cm: number
          intensity?: string
          level?: string
          premium?: boolean
          premium_at?: string | null
          sex?: string
          trains?: boolean
          updated_at?: string
          user_id: string
          weight_kg: number
        }
        Update: {
          age?: number
          created_at?: string
          days_per_week?: number
          goal?: string
          height_cm?: number
          intensity?: string
          level?: string
          premium?: boolean
          premium_at?: string | null
          sex?: string
          trains?: boolean
          updated_at?: string
          user_id?: string
          weight_kg?: number
        }
        Relationships: []
      }
      nx_app_ai_jobs: {
        Row: {
          cost: number
          created_at: string
          end_user_id: string
          error: string | null
          id: string
          ip: string | null
          kind: string
          project_id: string
          prompt: string
          result_path: string | null
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          cost?: number
          created_at?: string
          end_user_id: string
          error?: string | null
          id?: string
          ip?: string | null
          kind?: string
          project_id: string
          prompt: string
          result_path?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          cost?: number
          created_at?: string
          end_user_id?: string
          error?: string | null
          id?: string
          ip?: string | null
          kind?: string
          project_id?: string
          prompt?: string
          result_path?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: []
      }
      nx_app_ai_pause: {
        Row: {
          created_at: string
          project_id: string
          reason: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          project_id: string
          reason: string
        }
        Update: {
          created_at?: string
          project_id?: string
          reason?: string
        }
        Relationships: []
      }
      nx_app_bookings: {
        Row: {
          created_at: string
          customer_name: string
          customer_phone: string
          ends_at: string
          id: string
          ip: string | null
          minutes: number
          pro: string
          project_id: string
          service: string
          starts_at: string
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          customer_name: string
          customer_phone: string
          ends_at: string
          id?: string
          ip?: string | null
          minutes: number
          pro?: string
          project_id: string
          service: string
          starts_at: string
          status?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          customer_name?: string
          customer_phone?: string
          ends_at?: string
          id?: string
          ip?: string | null
          minutes?: number
          pro?: string
          project_id?: string
          service?: string
          starts_at?: string
          status?: string
          updated_at?: string
        }
        Relationships: []
      }
      nx_app_coupons: {
        Row: {
          active: boolean
          app_id: string
          code: string
          created_at: string
          created_by: string | null
          id: string
          kind: string
          value: number
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          app_id: string
          code: string
          created_at?: string
          created_by?: string | null
          id?: string
          kind?: string
          value: number
        }
        Update: {
          active?: boolean
          app_id?: string
          code?: string
          created_at?: string
          created_by?: string | null
          id?: string
          kind?: string
          value?: number
        }
        Relationships: []
      }
      nx_app_listings: {
        Row: {
          app_id: string
          base_key: string | null
          by_staff: boolean
          created_at: string
          description: string | null
          hidden: boolean
          id: string
          image: string | null
          name: string
          price: string | null
          seller: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          app_id: string
          base_key?: string | null
          by_staff?: boolean
          created_at?: string
          description?: string | null
          hidden?: boolean
          id?: string
          image?: string | null
          name: string
          price?: string | null
          seller?: string | null
          user_id?: string
        }
        Update: {
          app_id?: string
          base_key?: string | null
          by_staff?: boolean
          created_at?: string
          description?: string | null
          hidden?: boolean
          id?: string
          image?: string | null
          name?: string
          price?: string | null
          seller?: string | null
          user_id?: string
        }
        Relationships: []
      }
      nx_app_orders: {
        Row: {
          app_id: string
          buyer_email: string | null
          coupon_code: string | null
          created_at: string
          discount: number
          id: string
          items: NonNullable<Json>
          pay_ref: string | null
          seller_ids: string[]
          shipping: NonNullable<Json>
          shipping_cost: number
          status: string
          subtotal: number
          total: number
          updated_at: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          app_id: string
          buyer_email?: string | null
          coupon_code?: string | null
          created_at?: string
          discount?: number
          id?: string
          items?: NonNullable<Json>
          pay_ref?: string | null
          seller_ids?: string[]
          shipping?: NonNullable<Json>
          shipping_cost?: number
          status?: string
          subtotal?: number
          total?: number
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          app_id?: string
          buyer_email?: string | null
          coupon_code?: string | null
          created_at?: string
          discount?: number
          id?: string
          items?: NonNullable<Json>
          pay_ref?: string | null
          seller_ids?: string[]
          shipping?: NonNullable<Json>
          shipping_cost?: number
          status?: string
          subtotal?: number
          total?: number
          updated_at?: string
          user_id?: string | null
        }
        Relationships: []
      }
      nx_app_payment_configs: {
        Row: {
          account_label: string | null
          app_id: string
          owner_id: string
          provider: string
          secret_token: string | null
          status: string
          updated_at: string
          verified_at: string | null
        }
        ComputedFields: never
        Insert: {
          account_label?: string | null
          app_id: string
          owner_id: string
          provider: string
          secret_token?: string | null
          status?: string
          updated_at?: string
          verified_at?: string | null
        }
        Update: {
          account_label?: string | null
          app_id?: string
          owner_id?: string
          provider?: string
          secret_token?: string | null
          status?: string
          updated_at?: string
          verified_at?: string | null
        }
        Relationships: []
      }
      nx_app_providers: {
        Row: {
          app_id: string
          capability: string
          owner_id: string
          provider: string | null
          secret_token: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          app_id: string
          capability: string
          owner_id: string
          provider?: string | null
          secret_token?: string | null
          updated_at?: string
        }
        Update: {
          app_id?: string
          capability?: string
          owner_id?: string
          provider?: string | null
          secret_token?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      nx_app_roles: {
        Row: {
          app_id: string
          created_at: string
          email: string
          role: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          app_id: string
          created_at?: string
          email: string
          role: string
          user_id: string
        }
        Update: {
          app_id?: string
          created_at?: string
          email?: string
          role?: string
          user_id?: string
        }
        Relationships: []
      }
      nx_app_state: {
        Row: {
          app_id: string
          state: NonNullable<Json>
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          app_id: string
          state?: NonNullable<Json>
          updated_at?: string
          user_id?: string
        }
        Update: {
          app_id?: string
          state?: NonNullable<Json>
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      nx_app_stock: {
        Row: {
          app_id: string
          item_name: string
          qty: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          app_id: string
          item_name: string
          qty?: number
          updated_at?: string
        }
        Update: {
          app_id?: string
          item_name?: string
          qty?: number
          updated_at?: string
        }
        Relationships: []
      }
      nx_app_subscriptions: {
        Row: {
          app_id: string
          email: string | null
          plan: string
          renews_at: string | null
          status: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          app_id: string
          email?: string | null
          plan: string
          renews_at?: string | null
          status?: string
          updated_at?: string
          user_id?: string
        }
        Update: {
          app_id?: string
          email?: string | null
          plan?: string
          renews_at?: string | null
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      nx_app_tab_orders: {
        Row: {
          code: string
          created_at: string
          customer_name: string | null
          end_user_id: string | null
          id: string
          ip: string | null
          items: NonNullable<Json>
          kind: string
          method: string
          project_id: string
          status: string
          total: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          code: string
          created_at?: string
          customer_name?: string | null
          end_user_id?: string | null
          id?: string
          ip?: string | null
          items?: NonNullable<Json>
          kind: string
          method: string
          project_id: string
          status?: string
          total?: number
          updated_at?: string
        }
        Update: {
          code?: string
          created_at?: string
          customer_name?: string | null
          end_user_id?: string | null
          id?: string
          ip?: string | null
          items?: NonNullable<Json>
          kind?: string
          method?: string
          project_id?: string
          status?: string
          total?: number
          updated_at?: string
        }
        Relationships: []
      }
      nx_app_user_activity: {
        Row: {
          created_at: string
          end_user_id: string
          id: string
          kind: string
          project_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          end_user_id: string
          id: string
          kind: string
          project_id: string
        }
        Update: {
          created_at?: string
          end_user_id?: string
          id?: string
          kind?: string
          project_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "nx_app_user_activity_end_user_id_fkey"
            columns: ["end_user_id"]
            isOneToOne: false
            referencedRelation: "app_end_users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "nx_app_user_activity_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "ai_builder_projects"
            referencedColumns: ["id"]
          },
        ]
      }
      nx_app_user_state: {
        Row: {
          end_user_id: string
          id: string
          key: string
          project_id: string
          updated_at: string
          value: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          end_user_id: string
          id?: string
          key: string
          project_id: string
          updated_at?: string
          value?: NonNullable<Json>
        }
        Update: {
          end_user_id?: string
          id?: string
          key?: string
          project_id?: string
          updated_at?: string
          value?: NonNullable<Json>
        }
        Relationships: [
          {
            foreignKeyName: "nx_app_user_state_end_user_id_fkey"
            columns: ["end_user_id"]
            isOneToOne: false
            referencedRelation: "app_end_users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "nx_app_user_state_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "ai_builder_projects"
            referencedColumns: ["id"]
          },
        ]
      }
      nx_app_views: {
        Row: {
          app_id: string
          created_at: string
          id: number
          item_key: string | null
        }
        ComputedFields: never
        Insert: {
          app_id: string
          created_at?: string
          id?: number
          item_key?: string | null
        }
        Update: {
          app_id?: string
          created_at?: string
          id?: number
          item_key?: string | null
        }
        Relationships: []
      }
      nx_app_webhook_deliveries: {
        Row: {
          created_at: string
          error: string | null
          event: string
          id: string
          ms: number | null
          ok: boolean
          project_id: string
          status_code: number | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          error?: string | null
          event: string
          id?: string
          ms?: number | null
          ok?: boolean
          project_id: string
          status_code?: number | null
        }
        Update: {
          created_at?: string
          error?: string | null
          event?: string
          id?: string
          ms?: number | null
          ok?: boolean
          project_id?: string
          status_code?: number | null
        }
        Relationships: []
      }
      nx_app_webhooks: {
        Row: {
          enabled: boolean
          project_id: string
          secret: string
          updated_at: string
          url: string
        }
        ComputedFields: never
        Insert: {
          enabled?: boolean
          project_id: string
          secret: string
          updated_at?: string
          url: string
        }
        Update: {
          enabled?: boolean
          project_id?: string
          secret?: string
          updated_at?: string
          url?: string
        }
        Relationships: []
      }
      nx_conversations: {
        Row: {
          ai_enabled: boolean
          assigned_admin_id: string | null
          created_at: string
          id: string
          last_message_at: string
          last_message_preview: string | null
          status: string
          unread_for_admin: number
          unread_for_user: number
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          ai_enabled?: boolean
          assigned_admin_id?: string | null
          created_at?: string
          id?: string
          last_message_at?: string
          last_message_preview?: string | null
          status?: string
          unread_for_admin?: number
          unread_for_user?: number
          updated_at?: string
          user_id: string
        }
        Update: {
          ai_enabled?: boolean
          assigned_admin_id?: string | null
          created_at?: string
          id?: string
          last_message_at?: string
          last_message_preview?: string | null
          status?: string
          unread_for_admin?: number
          unread_for_user?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      nx_dlv_couriers: {
        Row: {
          app_id: string
          courier_token: string
          created_at: string
          order_id: string
        }
        ComputedFields: never
        Insert: {
          app_id: string
          courier_token: string
          created_at?: string
          order_id: string
        }
        Update: {
          app_id?: string
          courier_token?: string
          created_at?: string
          order_id?: string
        }
        Relationships: []
      }
      nx_dlv_orders: {
        Row: {
          app_id: string
          buyer_email: string | null
          created_at: string
          data: NonNullable<Json>
          id: string
          step: number
          total: number
          track_code: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          app_id: string
          buyer_email?: string | null
          created_at?: string
          data?: NonNullable<Json>
          id?: string
          step?: number
          total?: number
          track_code?: string | null
          updated_at?: string
          user_id?: string
        }
        Update: {
          app_id?: string
          buyer_email?: string | null
          created_at?: string
          data?: NonNullable<Json>
          id?: string
          step?: number
          total?: number
          track_code?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      nx_dlv_tracks: {
        Row: {
          address: string
          app_id: string
          code: string
          courier_name: string | null
          courier_token: string
          created_at: string
          delivered_at: string | null
          dest_lat: number | null
          dest_lng: number | null
          id: string
          lat: number | null
          lng: number | null
          order_no: number
          pos_at: string | null
          speed: number | null
          status: string
        }
        ComputedFields: never
        Insert: {
          address?: string
          app_id: string
          code: string
          courier_name?: string | null
          courier_token: string
          created_at?: string
          delivered_at?: string | null
          dest_lat?: number | null
          dest_lng?: number | null
          id?: string
          lat?: number | null
          lng?: number | null
          order_no: number
          pos_at?: string | null
          speed?: number | null
          status?: string
        }
        Update: {
          address?: string
          app_id?: string
          code?: string
          courier_name?: string | null
          courier_token?: string
          created_at?: string
          delivered_at?: string | null
          dest_lat?: number | null
          dest_lng?: number | null
          id?: string
          lat?: number | null
          lng?: number | null
          order_no?: number
          pos_at?: string | null
          speed?: number | null
          status?: string
        }
        Relationships: []
      }
      nx_messages: {
        Row: {
          attachment_name: string | null
          attachment_type: string | null
          attachment_url: string | null
          body: string | null
          conversation_id: string
          created_at: string
          delivered_at: string | null
          id: string
          is_ai: boolean
          read_at: string | null
          reply_to_id: string | null
          sender_id: string
          sender_role: string
        }
        ComputedFields: never
        Insert: {
          attachment_name?: string | null
          attachment_type?: string | null
          attachment_url?: string | null
          body?: string | null
          conversation_id: string
          created_at?: string
          delivered_at?: string | null
          id?: string
          is_ai?: boolean
          read_at?: string | null
          reply_to_id?: string | null
          sender_id: string
          sender_role: string
        }
        Update: {
          attachment_name?: string | null
          attachment_type?: string | null
          attachment_url?: string | null
          body?: string | null
          conversation_id?: string
          created_at?: string
          delivered_at?: string | null
          id?: string
          is_ai?: boolean
          read_at?: string | null
          reply_to_id?: string | null
          sender_id?: string
          sender_role?: string
        }
        Relationships: [
          {
            foreignKeyName: "nx_messages_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "nx_conversations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "nx_messages_reply_to_id_fkey"
            columns: ["reply_to_id"]
            isOneToOne: false
            referencedRelation: "nx_messages"
            referencedColumns: ["id"]
          },
        ]
      }
      nx_saas_alerts: {
        Row: {
          active: boolean
          entity: string
          message: string
          project_id: string
          record_id: string
          rule_id: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          active: boolean
          entity: string
          message: string
          project_id: string
          record_id: string
          rule_id: string
          updated_at?: string
          user_id: string
        }
        Update: {
          active?: boolean
          entity?: string
          message?: string
          project_id?: string
          record_id?: string
          rule_id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "nx_saas_alerts_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "ai_builder_projects"
            referencedColumns: ["id"]
          },
        ]
      }
      nx_saas_attachments: {
        Row: {
          capability: string
          created_at: string
          entity: string
          id: string
          mime: string
          name: string
          path: string
          project_id: string
          ready: boolean
          record_id: string
          size: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          capability: string
          created_at?: string
          entity: string
          id: string
          mime: string
          name: string
          path: string
          project_id: string
          ready?: boolean
          record_id: string
          size: number
          user_id: string
        }
        Update: {
          capability?: string
          created_at?: string
          entity?: string
          id?: string
          mime?: string
          name?: string
          path?: string
          project_id?: string
          ready?: boolean
          record_id?: string
          size?: number
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "nx_saas_attachments_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "ai_builder_projects"
            referencedColumns: ["id"]
          },
        ]
      }
      nx_saas_business: {
        Row: {
          bindings: NonNullable<Json>
          project_id: string
          tables: NonNullable<Json>
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          bindings: NonNullable<Json>
          project_id: string
          tables: NonNullable<Json>
          updated_at?: string
        }
        Update: {
          bindings?: NonNullable<Json>
          project_id?: string
          tables?: NonNullable<Json>
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "nx_saas_business_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: true
            referencedRelation: "ai_builder_projects"
            referencedColumns: ["id"]
          },
        ]
      }
      nx_saas_effect_runs: {
        Row: {
          created_at: string
          effect_id: string
          project_id: string
          record_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          effect_id: string
          project_id: string
          record_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          effect_id?: string
          project_id?: string
          record_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "nx_saas_effect_runs_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "ai_builder_projects"
            referencedColumns: ["id"]
          },
        ]
      }
      nx_saas_jobs: {
        Row: {
          created_at: string
          data: NonNullable<Json>
          id: string
          issues: NonNullable<Json>
          project_id: string | null
          repairs: number
          step: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          data?: NonNullable<Json>
          id?: string
          issues?: NonNullable<Json>
          project_id?: string | null
          repairs?: number
          step?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          data?: NonNullable<Json>
          id?: string
          issues?: NonNullable<Json>
          project_id?: string | null
          repairs?: number
          step?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      nx_typing: {
        Row: {
          conversation_id: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          conversation_id: string
          updated_at?: string
          user_id: string
        }
        Update: {
          conversation_id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "nx_typing_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "nx_conversations"
            referencedColumns: ["id"]
          },
        ]
      }
      nx_vault_file_versions: {
        Row: {
          created_at: string
          data: NonNullable<Json>
          encrypted_fields: string[]
          file_id: string
          id: string
          size_bytes: number
          user_id: string
          version: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          data: NonNullable<Json>
          encrypted_fields?: string[]
          file_id: string
          id?: string
          size_bytes?: number
          user_id: string
          version: number
        }
        Update: {
          created_at?: string
          data?: NonNullable<Json>
          encrypted_fields?: string[]
          file_id?: string
          id?: string
          size_bytes?: number
          user_id?: string
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "nx_vault_file_versions_file_id_fkey"
            columns: ["file_id"]
            isOneToOne: false
            referencedRelation: "nx_vault_files"
            referencedColumns: ["id"]
          },
        ]
      }
      nx_vault_files: {
        Row: {
          blind_index: NonNullable<Json>
          checksum: string
          created_at: string
          data: NonNullable<Json>
          encrypted_fields: string[]
          folder: string
          id: string
          name: string
          path: string
          project_id: string | null
          size_bytes: number
          updated_at: string
          user_id: string
          version: number
        }
        ComputedFields: never
        Insert: {
          blind_index?: NonNullable<Json>
          checksum?: string
          created_at?: string
          data?: NonNullable<Json>
          encrypted_fields?: string[]
          folder?: string
          id?: string
          name: string
          path: string
          project_id?: string | null
          size_bytes?: number
          updated_at?: string
          user_id?: string
          version?: number
        }
        Update: {
          blind_index?: NonNullable<Json>
          checksum?: string
          created_at?: string
          data?: NonNullable<Json>
          encrypted_fields?: string[]
          folder?: string
          id?: string
          name?: string
          path?: string
          project_id?: string | null
          size_bytes?: number
          updated_at?: string
          user_id?: string
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "nx_vault_files_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "ai_builder_projects"
            referencedColumns: ["id"]
          },
        ]
      }
      nx_vault_rows: {
        Row: {
          created_at: string
          data: NonNullable<Json>
          encrypted_fields: string[]
          id: string
          table_id: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          data?: NonNullable<Json>
          encrypted_fields?: string[]
          id?: string
          table_id: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          data?: NonNullable<Json>
          encrypted_fields?: string[]
          id?: string
          table_id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "nx_vault_rows_table_id_fkey"
            columns: ["table_id"]
            isOneToOne: false
            referencedRelation: "nx_vault_tables"
            referencedColumns: ["id"]
          },
        ]
      }
      nx_vault_tables: {
        Row: {
          columns: NonNullable<Json>
          created_at: string
          id: string
          name: string
          project_id: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          columns?: NonNullable<Json>
          created_at?: string
          id?: string
          name: string
          project_id?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          columns?: NonNullable<Json>
          created_at?: string
          id?: string
          name?: string
          project_id?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      nx_workspaces: {
        Row: {
          archived_at: string | null
          created_at: string
          deleted_at: string | null
          description: string | null
          id: string
          locale: string
          logo_url: string | null
          name: string
          owner_id: string
          prefix: string
          slug: string
          status: string
          timezone: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          archived_at?: string | null
          created_at?: string
          deleted_at?: string | null
          description?: string | null
          id?: string
          locale?: string
          logo_url?: string | null
          name: string
          owner_id: string
          prefix: string
          slug: string
          status?: string
          timezone?: string
          updated_at?: string
        }
        Update: {
          archived_at?: string | null
          created_at?: string
          deleted_at?: string | null
          description?: string | null
          id?: string
          locale?: string
          logo_url?: string | null
          name?: string
          owner_id?: string
          prefix?: string
          slug?: string
          status?: string
          timezone?: string
          updated_at?: string
        }
        Relationships: []
      }
      nx_ws_activity: {
        Row: {
          action: string
          actor_id: string | null
          created_at: string
          id: string
          metadata: NonNullable<Json>
          result: string
          target_id: string | null
          target_label: string | null
          target_type: string | null
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_id?: string | null
          created_at?: string
          id?: string
          metadata?: NonNullable<Json>
          result?: string
          target_id?: string | null
          target_label?: string | null
          target_type?: string | null
          workspace_id: string
        }
        Update: {
          action?: string
          actor_id?: string | null
          created_at?: string
          id?: string
          metadata?: NonNullable<Json>
          result?: string
          target_id?: string | null
          target_label?: string | null
          target_type?: string | null
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "nx_ws_activity_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "nx_workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      nx_ws_audit: {
        Row: {
          actor_id: string | null
          category: string
          created_at: string
          details: NonNullable<Json>
          event: string
          id: string
          outcome: string
          resource: string | null
          resource_id: string | null
          severity: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          actor_id?: string | null
          category: string
          created_at?: string
          details?: NonNullable<Json>
          event: string
          id?: string
          outcome?: string
          resource?: string | null
          resource_id?: string | null
          severity?: string
          workspace_id: string
        }
        Update: {
          actor_id?: string | null
          category?: string
          created_at?: string
          details?: NonNullable<Json>
          event?: string
          id?: string
          outcome?: string
          resource?: string | null
          resource_id?: string | null
          severity?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "nx_ws_audit_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "nx_workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      nx_ws_automation_runs: {
        Row: {
          automation_id: string
          created_at: string
          id: string
          message: string | null
          status: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          automation_id: string
          created_at?: string
          id?: string
          message?: string | null
          status?: string
          workspace_id: string
        }
        Update: {
          automation_id?: string
          created_at?: string
          id?: string
          message?: string | null
          status?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "nx_ws_automation_runs_automation_id_fkey"
            columns: ["automation_id"]
            isOneToOne: false
            referencedRelation: "nx_ws_automations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "nx_ws_automation_runs_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "nx_workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      nx_ws_automations: {
        Row: {
          action_type: string
          config: NonNullable<Json>
          created_at: string
          enabled: boolean
          id: string
          last_run_at: string | null
          name: string
          trigger_type: string
          updated_at: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          action_type: string
          config?: NonNullable<Json>
          created_at?: string
          enabled?: boolean
          id?: string
          last_run_at?: string | null
          name: string
          trigger_type: string
          updated_at?: string
          workspace_id: string
        }
        Update: {
          action_type?: string
          config?: NonNullable<Json>
          created_at?: string
          enabled?: boolean
          id?: string
          last_run_at?: string | null
          name?: string
          trigger_type?: string
          updated_at?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "nx_ws_automations_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "nx_workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      nx_ws_clients: {
        Row: {
          company: string | null
          created_at: string
          email: string | null
          id: string
          name: string
          notes: string | null
          phone: string | null
          status: string
          updated_at: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          company?: string | null
          created_at?: string
          email?: string | null
          id?: string
          name: string
          notes?: string | null
          phone?: string | null
          status?: string
          updated_at?: string
          workspace_id: string
        }
        Update: {
          company?: string | null
          created_at?: string
          email?: string | null
          id?: string
          name?: string
          notes?: string | null
          phone?: string | null
          status?: string
          updated_at?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "nx_ws_clients_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "nx_workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      nx_ws_comments: {
        Row: {
          author_id: string | null
          body: string
          created_at: string
          id: string
          mentions: NonNullable<Json>
          resolved_at: string | null
          resource_id: string
          resource_type: string
          status: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          author_id?: string | null
          body: string
          created_at?: string
          id?: string
          mentions?: NonNullable<Json>
          resolved_at?: string | null
          resource_id: string
          resource_type?: string
          status?: string
          workspace_id: string
        }
        Update: {
          author_id?: string | null
          body?: string
          created_at?: string
          id?: string
          mentions?: NonNullable<Json>
          resolved_at?: string | null
          resource_id?: string
          resource_type?: string
          status?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "nx_ws_comments_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "nx_workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      nx_ws_folders: {
        Row: {
          created_at: string
          id: string
          name: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          name: string
          workspace_id: string
        }
        Update: {
          created_at?: string
          id?: string
          name?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "nx_ws_folders_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "nx_workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      nx_ws_invites: {
        Row: {
          created_at: string
          email: string
          expires_at: string
          id: string
          invited_by: string | null
          role: Database["public"]["Enums"]["nx_ws_role"]
          status: string
          token: string
          updated_at: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email: string
          expires_at?: string
          id?: string
          invited_by?: string | null
          role?: Database["public"]["Enums"]["nx_ws_role"]
          status?: string
          token?: string
          updated_at?: string
          workspace_id: string
        }
        Update: {
          created_at?: string
          email?: string
          expires_at?: string
          id?: string
          invited_by?: string | null
          role?: Database["public"]["Enums"]["nx_ws_role"]
          status?: string
          token?: string
          updated_at?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "nx_ws_invites_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "nx_workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      nx_ws_knowledge: {
        Row: {
          audience: string | null
          brand_name: string | null
          colors: NonNullable<Json>
          permanent_instructions: string | null
          products: string | null
          references_files: NonNullable<Json>
          rules: string | null
          services: string | null
          tone: string | null
          typography: NonNullable<Json>
          updated_at: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          audience?: string | null
          brand_name?: string | null
          colors?: NonNullable<Json>
          permanent_instructions?: string | null
          products?: string | null
          references_files?: NonNullable<Json>
          rules?: string | null
          services?: string | null
          tone?: string | null
          typography?: NonNullable<Json>
          updated_at?: string
          workspace_id: string
        }
        Update: {
          audience?: string | null
          brand_name?: string | null
          colors?: NonNullable<Json>
          permanent_instructions?: string | null
          products?: string | null
          references_files?: NonNullable<Json>
          rules?: string | null
          services?: string | null
          tone?: string | null
          typography?: NonNullable<Json>
          updated_at?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "nx_ws_knowledge_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: true
            referencedRelation: "nx_workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      nx_ws_library: {
        Row: {
          content: NonNullable<Json>
          created_at: string
          created_by: string | null
          description: string | null
          id: string
          kind: string
          name: string
          shared: boolean
          updated_at: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          content?: NonNullable<Json>
          created_at?: string
          created_by?: string | null
          description?: string | null
          id?: string
          kind: string
          name: string
          shared?: boolean
          updated_at?: string
          workspace_id: string
        }
        Update: {
          content?: NonNullable<Json>
          created_at?: string
          created_by?: string | null
          description?: string | null
          id?: string
          kind?: string
          name?: string
          shared?: boolean
          updated_at?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "nx_ws_library_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "nx_workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      nx_ws_members: {
        Row: {
          created_at: string
          group_name: string | null
          id: string
          is_guest: boolean
          last_seen_at: string | null
          permissions: NonNullable<Json>
          role: Database["public"]["Enums"]["nx_ws_role"]
          user_id: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          group_name?: string | null
          id?: string
          is_guest?: boolean
          last_seen_at?: string | null
          permissions?: NonNullable<Json>
          role?: Database["public"]["Enums"]["nx_ws_role"]
          user_id: string
          workspace_id: string
        }
        Update: {
          created_at?: string
          group_name?: string | null
          id?: string
          is_guest?: boolean
          last_seen_at?: string | null
          permissions?: NonNullable<Json>
          role?: Database["public"]["Enums"]["nx_ws_role"]
          user_id?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "nx_ws_members_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "nx_workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      nx_ws_notifications: {
        Row: {
          body: string | null
          category: string
          created_at: string
          id: string
          link: string | null
          read_at: string | null
          title: string
          user_id: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          body?: string | null
          category?: string
          created_at?: string
          id?: string
          link?: string | null
          read_at?: string | null
          title: string
          user_id: string
          workspace_id: string
        }
        Update: {
          body?: string | null
          category?: string
          created_at?: string
          id?: string
          link?: string | null
          read_at?: string | null
          title?: string
          user_id?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "nx_ws_notifications_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "nx_workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      nx_ws_shares: {
        Row: {
          created_at: string
          created_by: string | null
          expires_at: string | null
          id: string
          mode: string
          resource_id: string
          resource_type: string
          revoked_at: string | null
          token: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          expires_at?: string | null
          id?: string
          mode?: string
          resource_id: string
          resource_type: string
          revoked_at?: string | null
          token?: string
          workspace_id: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          expires_at?: string | null
          id?: string
          mode?: string
          resource_id?: string
          resource_type?: string
          revoked_at?: string | null
          token?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "nx_ws_shares_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "nx_workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      nx_ws_webhooks: {
        Row: {
          created_at: string
          enabled: boolean
          events: NonNullable<Json>
          id: string
          last_called_at: string | null
          last_status: string | null
          name: string
          secret: string
          url: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          enabled?: boolean
          events?: NonNullable<Json>
          id?: string
          last_called_at?: string | null
          last_status?: string | null
          name: string
          secret?: string
          url: string
          workspace_id: string
        }
        Update: {
          created_at?: string
          enabled?: boolean
          events?: NonNullable<Json>
          id?: string
          last_called_at?: string | null
          last_status?: string | null
          name?: string
          secret?: string
          url?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "nx_ws_webhooks_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "nx_workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      orbita_audit_logs: {
        Row: {
          action: string
          created_at: string
          entity_id: string | null
          entity_type: string
          id: string
          metadata: Json | null
          organization_id: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          action: string
          created_at?: string
          entity_id?: string | null
          entity_type: string
          id?: string
          metadata?: Json | null
          organization_id: string
          user_id?: string | null
        }
        Update: {
          action?: string
          created_at?: string
          entity_id?: string | null
          entity_type?: string
          id?: string
          metadata?: Json | null
          organization_id?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "orbita_audit_logs_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "orbita_organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      orbita_clients: {
        Row: {
          created_at: string
          email: string | null
          id: string
          is_lead: boolean | null
          name: string
          organization_id: string
          phone: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email?: string | null
          id?: string
          is_lead?: boolean | null
          name: string
          organization_id: string
          phone?: string | null
        }
        Update: {
          created_at?: string
          email?: string | null
          id?: string
          is_lead?: boolean | null
          name?: string
          organization_id?: string
          phone?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "orbita_clients_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "orbita_organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      orbita_members: {
        Row: {
          created_at: string
          id: string
          organization_id: string
          role: Database["public"]["Enums"]["orbita_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          organization_id: string
          role?: Database["public"]["Enums"]["orbita_role"]
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          organization_id?: string
          role?: Database["public"]["Enums"]["orbita_role"]
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "orbita_members_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "orbita_organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      orbita_opportunities: {
        Row: {
          assigned_to: string | null
          client_id: string
          closed_at: string | null
          created_at: string
          id: string
          organization_id: string
          probability: number | null
          stage: string
          title: string
          value: number | null
        }
        ComputedFields: never
        Insert: {
          assigned_to?: string | null
          client_id: string
          closed_at?: string | null
          created_at?: string
          id?: string
          organization_id: string
          probability?: number | null
          stage: string
          title: string
          value?: number | null
        }
        Update: {
          assigned_to?: string | null
          client_id?: string
          closed_at?: string | null
          created_at?: string
          id?: string
          organization_id?: string
          probability?: number | null
          stage?: string
          title?: string
          value?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "orbita_opportunities_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "orbita_clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "orbita_opportunities_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "orbita_organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      orbita_organizations: {
        Row: {
          created_at: string
          id: string
          name: string
          slug: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          name: string
          slug: string
        }
        Update: {
          created_at?: string
          id?: string
          name?: string
          slug?: string
        }
        Relationships: []
      }
      orbita_projects: {
        Row: {
          budget: number | null
          client_id: string | null
          created_at: string
          deadline: string | null
          description: string | null
          id: string
          name: string
          organization_id: string
          status: Database["public"]["Enums"]["orbita_status"] | null
        }
        ComputedFields: never
        Insert: {
          budget?: number | null
          client_id?: string | null
          created_at?: string
          deadline?: string | null
          description?: string | null
          id?: string
          name: string
          organization_id: string
          status?: Database["public"]["Enums"]["orbita_status"] | null
        }
        Update: {
          budget?: number | null
          client_id?: string | null
          created_at?: string
          deadline?: string | null
          description?: string | null
          id?: string
          name?: string
          organization_id?: string
          status?: Database["public"]["Enums"]["orbita_status"] | null
        }
        Relationships: [
          {
            foreignKeyName: "orbita_projects_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "orbita_clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "orbita_projects_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "orbita_organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      orbita_tasks: {
        Row: {
          assigned_to: string | null
          completed_at: string | null
          created_at: string
          id: string
          organization_id: string
          priority: string | null
          project_id: string
          status: Database["public"]["Enums"]["orbita_task_status"] | null
          title: string
        }
        ComputedFields: never
        Insert: {
          assigned_to?: string | null
          completed_at?: string | null
          created_at?: string
          id?: string
          organization_id: string
          priority?: string | null
          project_id: string
          status?: Database["public"]["Enums"]["orbita_task_status"] | null
          title: string
        }
        Update: {
          assigned_to?: string | null
          completed_at?: string | null
          created_at?: string
          id?: string
          organization_id?: string
          priority?: string | null
          project_id?: string
          status?: Database["public"]["Enums"]["orbita_task_status"] | null
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "orbita_tasks_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "orbita_organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "orbita_tasks_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "orbita_projects"
            referencedColumns: ["id"]
          },
        ]
      }
      orbita_tickets: {
        Row: {
          assigned_to: string | null
          client_id: string | null
          created_at: string
          id: string
          organization_id: string
          priority: string | null
          status: Database["public"]["Enums"]["orbita_ticket_status"] | null
          subject: string
        }
        ComputedFields: never
        Insert: {
          assigned_to?: string | null
          client_id?: string | null
          created_at?: string
          id?: string
          organization_id: string
          priority?: string | null
          status?: Database["public"]["Enums"]["orbita_ticket_status"] | null
          subject: string
        }
        Update: {
          assigned_to?: string | null
          client_id?: string | null
          created_at?: string
          id?: string
          organization_id?: string
          priority?: string | null
          status?: Database["public"]["Enums"]["orbita_ticket_status"] | null
          subject?: string
        }
        Relationships: [
          {
            foreignKeyName: "orbita_tickets_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "orbita_clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "orbita_tickets_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "orbita_organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      orbita_transactions: {
        Row: {
          amount: number
          category: string | null
          created_at: string
          date: string
          description: string | null
          id: string
          organization_id: string
          project_id: string | null
          type: string | null
        }
        ComputedFields: never
        Insert: {
          amount: number
          category?: string | null
          created_at?: string
          date?: string
          description?: string | null
          id?: string
          organization_id: string
          project_id?: string | null
          type?: string | null
        }
        Update: {
          amount?: number
          category?: string | null
          created_at?: string
          date?: string
          description?: string | null
          id?: string
          organization_id?: string
          project_id?: string | null
          type?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "orbita_transactions_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "orbita_organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "orbita_transactions_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "orbita_projects"
            referencedColumns: ["id"]
          },
        ]
      }
      organization_members: {
        Row: {
          created_at: string
          id: string
          organization_id: string
          permissions: NonNullable<Json>
          role: string
          saas_user_id: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          organization_id: string
          permissions?: NonNullable<Json>
          role?: string
          saas_user_id?: string | null
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          organization_id?: string
          permissions?: NonNullable<Json>
          role?: string
          saas_user_id?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "organization_members_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "organization_members_saas_user_id_fkey"
            columns: ["saas_user_id"]
            isOneToOne: false
            referencedRelation: "saas_users"
            referencedColumns: ["id"]
          },
        ]
      }
      organizations: {
        Row: {
          created_at: string
          id: string
          is_primary: boolean
          name: string
          owner_id: string
          project_id: string | null
          settings: NonNullable<Json>
          slug: string
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          is_primary?: boolean
          name: string
          owner_id: string
          project_id?: string | null
          settings?: NonNullable<Json>
          slug: string
          status?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          is_primary?: boolean
          name?: string
          owner_id?: string
          project_id?: string | null
          settings?: NonNullable<Json>
          slug?: string
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "organizations_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "ai_builder_projects"
            referencedColumns: ["id"]
          },
        ]
      }
      owner_rate_limits: {
        Row: {
          actor_id: string
          bucket: string
          request_count: number
          window_started_at: string
        }
        ComputedFields: never
        Insert: {
          actor_id: string
          bucket: string
          request_count?: number
          window_started_at?: string
        }
        Update: {
          actor_id?: string
          bucket?: string
          request_count?: number
          window_started_at?: string
        }
        Relationships: []
      }
      page_components: {
        Row: {
          content: NonNullable<Json>
          created_at: string
          id: string
          order_index: number
          page_id: string
          styles: NonNullable<Json>
          type: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          content?: NonNullable<Json>
          created_at?: string
          id?: string
          order_index?: number
          page_id: string
          styles?: NonNullable<Json>
          type: string
          updated_at?: string
          user_id: string
        }
        Update: {
          content?: NonNullable<Json>
          created_at?: string
          id?: string
          order_index?: number
          page_id?: string
          styles?: NonNullable<Json>
          type?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "page_components_page_id_fkey"
            columns: ["page_id"]
            isOneToOne: false
            referencedRelation: "builder_pages"
            referencedColumns: ["id"]
          },
        ]
      }
      payment_gateways: {
        Row: {
          access_token: string | null
          created_at: string
          environment: string
          id: string
          last_tested_at: string | null
          provider: string
          public_key: string | null
          status: string
          updated_at: string
          user_id: string
          webhook_secret: string | null
          webhook_url: string | null
        }
        ComputedFields: never
        Insert: {
          access_token?: string | null
          created_at?: string
          environment?: string
          id?: string
          last_tested_at?: string | null
          provider: string
          public_key?: string | null
          status?: string
          updated_at?: string
          user_id: string
          webhook_secret?: string | null
          webhook_url?: string | null
        }
        Update: {
          access_token?: string | null
          created_at?: string
          environment?: string
          id?: string
          last_tested_at?: string | null
          provider?: string
          public_key?: string | null
          status?: string
          updated_at?: string
          user_id?: string
          webhook_secret?: string | null
          webhook_url?: string | null
        }
        Relationships: []
      }
      payment_links: {
        Row: {
          active: boolean
          amount: number
          created_at: string
          description: string | null
          gateway: string | null
          id: string
          image_url: string | null
          product_name: string
          slug: string
          type: string
          updated_at: string
          url: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          amount: number
          created_at?: string
          description?: string | null
          gateway?: string | null
          id?: string
          image_url?: string | null
          product_name: string
          slug: string
          type?: string
          updated_at?: string
          url?: string | null
          user_id: string
        }
        Update: {
          active?: boolean
          amount?: number
          created_at?: string
          description?: string | null
          gateway?: string | null
          id?: string
          image_url?: string | null
          product_name?: string
          slug?: string
          type?: string
          updated_at?: string
          url?: string | null
          user_id?: string
        }
        Relationships: []
      }
      payment_methods_safe: {
        Row: {
          brand: string | null
          created_at: string
          exp_month: number | null
          exp_year: number | null
          holder_name_masked: string | null
          id: string
          is_default: boolean
          last4: string | null
          method_type: string
          provider: string
          provider_customer_id: string | null
          provider_payment_method_id: string
          status: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          brand?: string | null
          created_at?: string
          exp_month?: number | null
          exp_year?: number | null
          holder_name_masked?: string | null
          id?: string
          is_default?: boolean
          last4?: string | null
          method_type?: string
          provider?: string
          provider_customer_id?: string | null
          provider_payment_method_id: string
          status?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          brand?: string | null
          created_at?: string
          exp_month?: number | null
          exp_year?: number | null
          holder_name_masked?: string | null
          id?: string
          is_default?: boolean
          last4?: string | null
          method_type?: string
          provider?: string
          provider_customer_id?: string | null
          provider_payment_method_id?: string
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      payment_sales: {
        Row: {
          amount: number
          created_at: string
          customer_email: string | null
          customer_name: string | null
          external_id: string | null
          gateway: string | null
          id: string
          occurred_at: string
          payment_method: string | null
          product_name: string
          status: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          created_at?: string
          customer_email?: string | null
          customer_name?: string | null
          external_id?: string | null
          gateway?: string | null
          id?: string
          occurred_at?: string
          payment_method?: string | null
          product_name: string
          status?: string
          user_id: string
        }
        Update: {
          amount?: number
          created_at?: string
          customer_email?: string | null
          customer_name?: string | null
          external_id?: string | null
          gateway?: string | null
          id?: string
          occurred_at?: string
          payment_method?: string | null
          product_name?: string
          status?: string
          user_id?: string
        }
        Relationships: []
      }
      payment_subscriptions: {
        Row: {
          amount: number
          created_at: string
          customer_email: string | null
          customer_name: string | null
          external_id: string | null
          gateway: string | null
          id: string
          next_charge_at: string | null
          plan_name: string
          status: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          created_at?: string
          customer_email?: string | null
          customer_name?: string | null
          external_id?: string | null
          gateway?: string | null
          id?: string
          next_charge_at?: string | null
          plan_name: string
          status?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          amount?: number
          created_at?: string
          customer_email?: string | null
          customer_name?: string | null
          external_id?: string | null
          gateway?: string | null
          id?: string
          next_charge_at?: string | null
          plan_name?: string
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      payment_webhook_events: {
        Row: {
          event_id: string
          event_type: string | null
          gateway: string
          id: string
          payload: Json | null
          processed_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          event_id: string
          event_type?: string | null
          gateway: string
          id?: string
          payload?: Json | null
          processed_at?: string
          user_id: string
        }
        Update: {
          event_id?: string
          event_type?: string | null
          gateway?: string
          id?: string
          payload?: Json | null
          processed_at?: string
          user_id?: string
        }
        Relationships: []
      }
      payments: {
        Row: {
          amount_cents: number
          created_at: string
          currency: string
          description: string | null
          failed_at: string | null
          failure_reason_safe: string | null
          id: string
          invoice_id: string | null
          metadata_safe: NonNullable<Json>
          paid_at: string | null
          payment_type: string
          provider: string
          provider_customer_id: string | null
          provider_payment_id: string | null
          status: string
          subscription_id: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          amount_cents?: number
          created_at?: string
          currency?: string
          description?: string | null
          failed_at?: string | null
          failure_reason_safe?: string | null
          id?: string
          invoice_id?: string | null
          metadata_safe?: NonNullable<Json>
          paid_at?: string | null
          payment_type?: string
          provider?: string
          provider_customer_id?: string | null
          provider_payment_id?: string | null
          status?: string
          subscription_id?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          amount_cents?: number
          created_at?: string
          currency?: string
          description?: string | null
          failed_at?: string | null
          failure_reason_safe?: string | null
          id?: string
          invoice_id?: string | null
          metadata_safe?: NonNullable<Json>
          paid_at?: string | null
          payment_type?: string
          provider?: string
          provider_customer_id?: string | null
          provider_payment_id?: string | null
          status?: string
          subscription_id?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "payments_subscription_id_fkey"
            columns: ["subscription_id"]
            isOneToOne: false
            referencedRelation: "subscriptions"
            referencedColumns: ["id"]
          },
        ]
      }
      payout_requests: {
        Row: {
          affiliate_id: string
          amount_cents: number
          created_at: string
          id: string
          ledger_reference: string | null
          paid_at: string | null
          period: string
          processed_at: string | null
          requested_at: string
          status: Database["public"]["Enums"]["payout_status"]
        }
        ComputedFields: never
        Insert: {
          affiliate_id: string
          amount_cents: number
          created_at?: string
          id?: string
          ledger_reference?: string | null
          paid_at?: string | null
          period?: string
          processed_at?: string | null
          requested_at?: string
          status?: Database["public"]["Enums"]["payout_status"]
        }
        Update: {
          affiliate_id?: string
          amount_cents?: number
          created_at?: string
          id?: string
          ledger_reference?: string | null
          paid_at?: string | null
          period?: string
          processed_at?: string | null
          requested_at?: string
          status?: Database["public"]["Enums"]["payout_status"]
        }
        Relationships: [
          {
            foreignKeyName: "payout_requests_affiliate_id_fkey"
            columns: ["affiliate_id"]
            isOneToOne: false
            referencedRelation: "affiliate_admins"
            referencedColumns: ["id"]
          },
        ]
      }
      pd_certificates: {
        Row: {
          code: string
          created_at: string
          id: string
          student_name: string
          track: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          code?: string
          created_at?: string
          id?: string
          student_name: string
          track: string
          user_id: string
        }
        Update: {
          code?: string
          created_at?: string
          id?: string
          student_name?: string
          track?: string
          user_id?: string
        }
        Relationships: []
      }
      pd_lessons: {
        Row: {
          category: string
          content: NonNullable<Json>
          created_at: string
          exercise_done: boolean
          favorite: boolean
          goal: string | null
          id: string
          level: string
          minutes: number
          progress: number
          quiz_score: number | null
          status: string
          topic: string
          track: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          category?: string
          content?: NonNullable<Json>
          created_at?: string
          exercise_done?: boolean
          favorite?: boolean
          goal?: string | null
          id?: string
          level?: string
          minutes?: number
          progress?: number
          quiz_score?: number | null
          status?: string
          topic: string
          track?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          category?: string
          content?: NonNullable<Json>
          created_at?: string
          exercise_done?: boolean
          favorite?: boolean
          goal?: string | null
          id?: string
          level?: string
          minutes?: number
          progress?: number
          quiz_score?: number | null
          status?: string
          topic?: string
          track?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      pd_notes: {
        Row: {
          body: string
          created_at: string
          id: string
          lesson_id: string
          section: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          body: string
          created_at?: string
          id?: string
          lesson_id: string
          section?: string | null
          user_id: string
        }
        Update: {
          body?: string
          created_at?: string
          id?: string
          lesson_id?: string
          section?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "pd_notes_lesson_id_fkey"
            columns: ["lesson_id"]
            isOneToOne: false
            referencedRelation: "pd_lessons"
            referencedColumns: ["id"]
          },
        ]
      }
      pf_access_logs: {
        Row: {
          action: string
          created_at: string
          id: string
          owner_id: string
          target: string | null
        }
        ComputedFields: never
        Insert: {
          action: string
          created_at?: string
          id?: string
          owner_id?: string
          target?: string | null
        }
        Update: {
          action?: string
          created_at?: string
          id?: string
          owner_id?: string
          target?: string | null
        }
        Relationships: []
      }
      pf_appointments: {
        Row: {
          created_at: string
          duration_min: number
          id: string
          modality: string
          owner_id: string
          paid: boolean
          patient_id: string
          price: number
          starts_at: string
          status: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          duration_min?: number
          id?: string
          modality?: string
          owner_id?: string
          paid?: boolean
          patient_id: string
          price?: number
          starts_at: string
          status?: string
        }
        Update: {
          created_at?: string
          duration_min?: number
          id?: string
          modality?: string
          owner_id?: string
          paid?: boolean
          patient_id?: string
          price?: number
          starts_at?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "pf_appointments_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "pf_patients"
            referencedColumns: ["id"]
          },
        ]
      }
      pf_patients: {
        Row: {
          active: boolean
          address: string | null
          admin_notes: string | null
          birth_date: string | null
          cpf: string | null
          created_at: string
          email: string | null
          emergency_contact: string | null
          id: string
          name: string
          owner_id: string
          phone: string | null
          session_price: number | null
          start_date: string | null
          updated_at: string
          whatsapp: string | null
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          address?: string | null
          admin_notes?: string | null
          birth_date?: string | null
          cpf?: string | null
          created_at?: string
          email?: string | null
          emergency_contact?: string | null
          id?: string
          name: string
          owner_id?: string
          phone?: string | null
          session_price?: number | null
          start_date?: string | null
          updated_at?: string
          whatsapp?: string | null
        }
        Update: {
          active?: boolean
          address?: string | null
          admin_notes?: string | null
          birth_date?: string | null
          cpf?: string | null
          created_at?: string
          email?: string | null
          emergency_contact?: string | null
          id?: string
          name?: string
          owner_id?: string
          phone?: string | null
          session_price?: number | null
          start_date?: string | null
          updated_at?: string
          whatsapp?: string | null
        }
        Relationships: []
      }
      pf_record_history: {
        Row: {
          changed_at: string
          id: string
          owner_id: string
          record_id: string
          snapshot: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          changed_at?: string
          id?: string
          owner_id: string
          record_id: string
          snapshot: NonNullable<Json>
        }
        Update: {
          changed_at?: string
          id?: string
          owner_id?: string
          record_id?: string
          snapshot?: NonNullable<Json>
        }
        Relationships: [
          {
            foreignKeyName: "pf_record_history_record_id_fkey"
            columns: ["record_id"]
            isOneToOne: false
            referencedRelation: "pf_records"
            referencedColumns: ["id"]
          },
        ]
      }
      pf_records: {
        Row: {
          created_at: string
          evolution: string | null
          id: string
          modality: string | null
          mood: number | null
          next_plan: string | null
          observations: string | null
          owner_id: string
          patient_id: string
          private_notes: string | null
          session_date: string
          theme: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          evolution?: string | null
          id?: string
          modality?: string | null
          mood?: number | null
          next_plan?: string | null
          observations?: string | null
          owner_id?: string
          patient_id: string
          private_notes?: string | null
          session_date?: string
          theme?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          evolution?: string | null
          id?: string
          modality?: string | null
          mood?: number | null
          next_plan?: string | null
          observations?: string | null
          owner_id?: string
          patient_id?: string
          private_notes?: string | null
          session_date?: string
          theme?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "pf_records_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "pf_patients"
            referencedColumns: ["id"]
          },
        ]
      }
      plans: {
        Row: {
          created_at: string
          features: NonNullable<Json>
          id: string
          limits: NonNullable<Json>
          name: string
          price_cents: number
          slug: string
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          features?: NonNullable<Json>
          id?: string
          limits?: NonNullable<Json>
          name: string
          price_cents?: number
          slug: string
          status?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          features?: NonNullable<Json>
          id?: string
          limits?: NonNullable<Json>
          name?: string
          price_cents?: number
          slug?: string
          status?: string
          updated_at?: string
        }
        Relationships: []
      }
      profiles: {
        Row: {
          assistant_level: string
          avatar_url: string | null
          created_at: string
          display_name: string | null
          experience_style: string
          full_name: string | null
          has_seen_trial_offer: boolean
          id: string
          last_seen_at: string | null
          nexora_personality: string
          onboarding_completed: boolean
          onboarding_step: number
          onboarding_version: number
          plan: string
          plan_source: string
          preferred_language: string
          primary_goals: string[]
          pro_bonus_granted_at: string | null
          role_context: string | null
          subscription_status: string
          team_size: string | null
          timezone: string | null
          trial_ends_at: string | null
          trial_started_at: string | null
          trial_status: string
          trial_used: boolean
          updated_at: string
          user_type: string | null
        }
        ComputedFields: never
        Insert: {
          assistant_level?: string
          avatar_url?: string | null
          created_at?: string
          display_name?: string | null
          experience_style?: string
          full_name?: string | null
          has_seen_trial_offer?: boolean
          id: string
          last_seen_at?: string | null
          nexora_personality?: string
          onboarding_completed?: boolean
          onboarding_step?: number
          onboarding_version?: number
          plan?: string
          plan_source?: string
          preferred_language?: string
          primary_goals?: string[]
          pro_bonus_granted_at?: string | null
          role_context?: string | null
          subscription_status?: string
          team_size?: string | null
          timezone?: string | null
          trial_ends_at?: string | null
          trial_started_at?: string | null
          trial_status?: string
          trial_used?: boolean
          updated_at?: string
          user_type?: string | null
        }
        Update: {
          assistant_level?: string
          avatar_url?: string | null
          created_at?: string
          display_name?: string | null
          experience_style?: string
          full_name?: string | null
          has_seen_trial_offer?: boolean
          id?: string
          last_seen_at?: string | null
          nexora_personality?: string
          onboarding_completed?: boolean
          onboarding_step?: number
          onboarding_version?: number
          plan?: string
          plan_source?: string
          preferred_language?: string
          primary_goals?: string[]
          pro_bonus_granted_at?: string | null
          role_context?: string | null
          subscription_status?: string
          team_size?: string | null
          timezone?: string | null
          trial_ends_at?: string | null
          trial_started_at?: string | null
          trial_status?: string
          trial_used?: boolean
          updated_at?: string
          user_type?: string | null
        }
        Relationships: []
      }
      project_activity: {
        Row: {
          actor: string
          area: string
          created_at: string
          detail: NonNullable<Json>
          event: string
          id: string
          project_id: string
          result: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          actor?: string
          area: string
          created_at?: string
          detail?: NonNullable<Json>
          event: string
          id?: string
          project_id: string
          result?: string
          user_id: string
        }
        Update: {
          actor?: string
          area?: string
          created_at?: string
          detail?: NonNullable<Json>
          event?: string
          id?: string
          project_id?: string
          result?: string
          user_id?: string
        }
        Relationships: []
      }
      project_alerts: {
        Row: {
          acknowledged_at: string | null
          created_at: string
          detail: NonNullable<Json>
          fingerprint: string
          id: string
          kind: string
          message: string
          project_id: string | null
          resolved_at: string | null
          severity: string
          status: string
          title: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          acknowledged_at?: string | null
          created_at?: string
          detail?: NonNullable<Json>
          fingerprint: string
          id?: string
          kind: string
          message: string
          project_id?: string | null
          resolved_at?: string | null
          severity?: string
          status?: string
          title: string
          updated_at?: string
          user_id: string
        }
        Update: {
          acknowledged_at?: string | null
          created_at?: string
          detail?: NonNullable<Json>
          fingerprint?: string
          id?: string
          kind?: string
          message?: string
          project_id?: string | null
          resolved_at?: string | null
          severity?: string
          status?: string
          title?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      project_audit_events: {
        Row: {
          action: string
          created_at: string
          entity: string
          entity_id: string | null
          id: string
          metadata: NonNullable<Json>
          organization_id: string | null
          project_id: string | null
          result: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          action: string
          created_at?: string
          entity: string
          entity_id?: string | null
          id?: string
          metadata?: NonNullable<Json>
          organization_id?: string | null
          project_id?: string | null
          result?: string
          user_id?: string | null
        }
        Update: {
          action?: string
          created_at?: string
          entity?: string
          entity_id?: string | null
          id?: string
          metadata?: NonNullable<Json>
          organization_id?: string | null
          project_id?: string | null
          result?: string
          user_id?: string | null
        }
        Relationships: []
      }
      project_automation_runs: {
        Row: {
          automation_id: string
          created_at: string
          id: string
          matched: boolean
          result: NonNullable<Json>
          status: string
          trigger: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          automation_id: string
          created_at?: string
          id?: string
          matched?: boolean
          result?: NonNullable<Json>
          status: string
          trigger: string
          user_id: string
        }
        Update: {
          automation_id?: string
          created_at?: string
          id?: string
          matched?: boolean
          result?: NonNullable<Json>
          status?: string
          trigger?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "project_automation_runs_automation_id_fkey"
            columns: ["automation_id"]
            isOneToOne: false
            referencedRelation: "project_automations"
            referencedColumns: ["id"]
          },
        ]
      }
      project_automations: {
        Row: {
          action: NonNullable<Json>
          condition: NonNullable<Json>
          created_at: string
          enabled: boolean
          id: string
          last_run_at: string | null
          name: string
          project_id: string | null
          trigger: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          action?: NonNullable<Json>
          condition?: NonNullable<Json>
          created_at?: string
          enabled?: boolean
          id?: string
          last_run_at?: string | null
          name: string
          project_id?: string | null
          trigger: string
          updated_at?: string
          user_id: string
        }
        Update: {
          action?: NonNullable<Json>
          condition?: NonNullable<Json>
          created_at?: string
          enabled?: boolean
          id?: string
          last_run_at?: string | null
          name?: string
          project_id?: string | null
          trigger?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      project_change_sets: {
        Row: {
          agent: string | null
          build_id: string | null
          command_id: string | null
          created_at: string
          diff: NonNullable<Json>
          files: NonNullable<Json>
          id: string
          project_id: string
          skill_id: string | null
          summary: NonNullable<Json>
          user_id: string
          version_id: string | null
          version_number: number | null
        }
        ComputedFields: never
        Insert: {
          agent?: string | null
          build_id?: string | null
          command_id?: string | null
          created_at?: string
          diff?: NonNullable<Json>
          files?: NonNullable<Json>
          id?: string
          project_id: string
          skill_id?: string | null
          summary?: NonNullable<Json>
          user_id: string
          version_id?: string | null
          version_number?: number | null
        }
        Update: {
          agent?: string | null
          build_id?: string | null
          command_id?: string | null
          created_at?: string
          diff?: NonNullable<Json>
          files?: NonNullable<Json>
          id?: string
          project_id?: string
          skill_id?: string | null
          summary?: NonNullable<Json>
          user_id?: string
          version_id?: string | null
          version_number?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "project_change_sets_command_id_fkey"
            columns: ["command_id"]
            isOneToOne: false
            referencedRelation: "project_commands"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "project_change_sets_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "ai_builder_projects"
            referencedColumns: ["id"]
          },
        ]
      }
      project_code_builds: {
        Row: {
          build_version: number
          created_at: string
          failure_code: string | null
          failure_detail: string | null
          file_count: number
          generator_version: string
          id: string
          project_id: string
          spec_id: string | null
          spec_version: number | null
          status: string
          summary: NonNullable<Json>
          total_bytes: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          build_version: number
          created_at?: string
          failure_code?: string | null
          failure_detail?: string | null
          file_count?: number
          generator_version?: string
          id?: string
          project_id: string
          spec_id?: string | null
          spec_version?: number | null
          status?: string
          summary?: NonNullable<Json>
          total_bytes?: number
          user_id: string
        }
        Update: {
          build_version?: number
          created_at?: string
          failure_code?: string | null
          failure_detail?: string | null
          file_count?: number
          generator_version?: string
          id?: string
          project_id?: string
          spec_id?: string | null
          spec_version?: number | null
          status?: string
          summary?: NonNullable<Json>
          total_bytes?: number
          user_id?: string
        }
        Relationships: []
      }
      project_commands: {
        Row: {
          changed_project: boolean
          completed_at: string | null
          content: string
          context: NonNullable<Json>
          created_at: string
          credits_used: number
          error: string | null
          id: string
          intent: string | null
          organization_id: string | null
          project_id: string
          result_version_id: string | null
          result_version_number: number | null
          status: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          changed_project?: boolean
          completed_at?: string | null
          content: string
          context?: NonNullable<Json>
          created_at?: string
          credits_used?: number
          error?: string | null
          id?: string
          intent?: string | null
          organization_id?: string | null
          project_id: string
          result_version_id?: string | null
          result_version_number?: number | null
          status?: string
          user_id: string
        }
        Update: {
          changed_project?: boolean
          completed_at?: string | null
          content?: string
          context?: NonNullable<Json>
          created_at?: string
          credits_used?: number
          error?: string | null
          id?: string
          intent?: string | null
          organization_id?: string | null
          project_id?: string
          result_version_id?: string | null
          result_version_number?: number | null
          status?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "project_commands_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "ai_builder_projects"
            referencedColumns: ["id"]
          },
        ]
      }
      project_comments: {
        Row: {
          body: string
          created_at: string
          id: string
          mentions: NonNullable<Json>
          parent_id: string | null
          project_id: string
          resolved_at: string | null
          status: string
          target: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          body: string
          created_at?: string
          id?: string
          mentions?: NonNullable<Json>
          parent_id?: string | null
          project_id: string
          resolved_at?: string | null
          status?: string
          target?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          body?: string
          created_at?: string
          id?: string
          mentions?: NonNullable<Json>
          parent_id?: string | null
          project_id?: string
          resolved_at?: string | null
          status?: string
          target?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "project_comments_parent_id_fkey"
            columns: ["parent_id"]
            isOneToOne: false
            referencedRelation: "project_comments"
            referencedColumns: ["id"]
          },
        ]
      }
      project_decisions: {
        Row: {
          alternatives: NonNullable<Json>
          created_at: string
          decided_by: string
          decision: string
          id: string
          impact: NonNullable<Json>
          project_id: string
          rationale: string
          scope: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          alternatives?: NonNullable<Json>
          created_at?: string
          decided_by?: string
          decision: string
          id?: string
          impact?: NonNullable<Json>
          project_id: string
          rationale: string
          scope: string
          user_id: string
        }
        Update: {
          alternatives?: NonNullable<Json>
          created_at?: string
          decided_by?: string
          decision?: string
          id?: string
          impact?: NonNullable<Json>
          project_id?: string
          rationale?: string
          scope?: string
          user_id?: string
        }
        Relationships: []
      }
      project_documentation: {
        Row: {
          content: string
          created_at: string
          evidence: NonNullable<Json>
          generated_from: string | null
          id: string
          project_id: string
          section: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          content: string
          created_at?: string
          evidence?: NonNullable<Json>
          generated_from?: string | null
          id?: string
          project_id: string
          section: string
          updated_at?: string
          user_id: string
        }
        Update: {
          content?: string
          created_at?: string
          evidence?: NonNullable<Json>
          generated_from?: string | null
          id?: string
          project_id?: string
          section?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      project_domain_events: {
        Row: {
          created_at: string
          detail: NonNullable<Json>
          domain: string
          domain_id: string | null
          event: string
          id: string
          project_id: string | null
          status: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          detail?: NonNullable<Json>
          domain: string
          domain_id?: string | null
          event: string
          id?: string
          project_id?: string | null
          status?: string
          user_id: string
        }
        Update: {
          created_at?: string
          detail?: NonNullable<Json>
          domain?: string
          domain_id?: string | null
          event?: string
          id?: string
          project_id?: string | null
          status?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "project_domain_events_domain_id_fkey"
            columns: ["domain_id"]
            isOneToOne: false
            referencedRelation: "custom_domains"
            referencedColumns: ["id"]
          },
        ]
      }
      project_files: {
        Row: {
          build_id: string
          build_version: number
          bytes: number
          content: string
          created_at: string
          id: string
          language: string
          path: string
          project_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          build_id: string
          build_version: number
          bytes?: number
          content: string
          created_at?: string
          id?: string
          language?: string
          path: string
          project_id: string
          user_id: string
        }
        Update: {
          build_id?: string
          build_version?: number
          bytes?: number
          content?: string
          created_at?: string
          id?: string
          language?: string
          path?: string
          project_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "project_files_build_id_fkey"
            columns: ["build_id"]
            isOneToOne: false
            referencedRelation: "project_code_builds"
            referencedColumns: ["id"]
          },
        ]
      }
      project_living_changelog: {
        Row: {
          affected_apis: string[]
          affected_modules: string[]
          affected_routes: string[]
          affected_tables: string[]
          applied: boolean
          changed_domains: string[]
          created_at: string
          diff: NonNullable<Json>
          from_master_version: number | null
          id: string
          impact: NonNullable<Json>
          project_id: string
          regenerated: string[]
          risk: string
          to_master_version: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          affected_apis?: string[]
          affected_modules?: string[]
          affected_routes?: string[]
          affected_tables?: string[]
          applied?: boolean
          changed_domains?: string[]
          created_at?: string
          diff?: NonNullable<Json>
          from_master_version?: number | null
          id?: string
          impact?: NonNullable<Json>
          project_id: string
          regenerated?: string[]
          risk?: string
          to_master_version: number
          user_id: string
        }
        Update: {
          affected_apis?: string[]
          affected_modules?: string[]
          affected_routes?: string[]
          affected_tables?: string[]
          applied?: boolean
          changed_domains?: string[]
          created_at?: string
          diff?: NonNullable<Json>
          from_master_version?: number | null
          id?: string
          impact?: NonNullable<Json>
          project_id?: string
          regenerated?: string[]
          risk?: string
          to_master_version?: number
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "project_living_changelog_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "ai_builder_projects"
            referencedColumns: ["id"]
          },
        ]
      }
      project_living_versions: {
        Row: {
          ai_hash: string | null
          architecture_hash: string | null
          business_hash: string | null
          created_at: string
          database_hash: string | null
          features_hash: string | null
          frontend_hash: string | null
          id: string
          master_version: number
          project_id: string
          quality_hash: string | null
          snapshot: NonNullable<Json>
          user_id: string
        }
        ComputedFields: never
        Insert: {
          ai_hash?: string | null
          architecture_hash?: string | null
          business_hash?: string | null
          created_at?: string
          database_hash?: string | null
          features_hash?: string | null
          frontend_hash?: string | null
          id?: string
          master_version: number
          project_id: string
          quality_hash?: string | null
          snapshot?: NonNullable<Json>
          user_id: string
        }
        Update: {
          ai_hash?: string | null
          architecture_hash?: string | null
          business_hash?: string | null
          created_at?: string
          database_hash?: string | null
          features_hash?: string | null
          frontend_hash?: string | null
          id?: string
          master_version?: number
          project_id?: string
          quality_hash?: string | null
          snapshot?: NonNullable<Json>
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "project_living_versions_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "ai_builder_projects"
            referencedColumns: ["id"]
          },
        ]
      }
      project_master_document_history: {
        Row: {
          changed_by: string | null
          created_at: string
          diff: NonNullable<Json>
          document: NonNullable<Json>
          id: string
          master_id: string
          project_id: string
          user_id: string
          version: number
        }
        ComputedFields: never
        Insert: {
          changed_by?: string | null
          created_at?: string
          diff?: NonNullable<Json>
          document: NonNullable<Json>
          id?: string
          master_id: string
          project_id: string
          user_id: string
          version: number
        }
        Update: {
          changed_by?: string | null
          created_at?: string
          diff?: NonNullable<Json>
          document?: NonNullable<Json>
          id?: string
          master_id?: string
          project_id?: string
          user_id?: string
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "project_master_document_history_master_id_fkey"
            columns: ["master_id"]
            isOneToOne: false
            referencedRelation: "project_master_documents"
            referencedColumns: ["id"]
          },
        ]
      }
      project_master_documents: {
        Row: {
          audit: NonNullable<Json>
          checksum: string
          created_at: string
          document: NonNullable<Json>
          id: string
          locked_at: string | null
          project_id: string
          status: string
          updated_at: string
          user_id: string
          version: number
        }
        ComputedFields: never
        Insert: {
          audit?: NonNullable<Json>
          checksum?: string
          created_at?: string
          document?: NonNullable<Json>
          id?: string
          locked_at?: string | null
          project_id: string
          status?: string
          updated_at?: string
          user_id: string
          version?: number
        }
        Update: {
          audit?: NonNullable<Json>
          checksum?: string
          created_at?: string
          document?: NonNullable<Json>
          id?: string
          locked_at?: string | null
          project_id?: string
          status?: string
          updated_at?: string
          user_id?: string
          version?: number
        }
        Relationships: []
      }
      project_memory: {
        Row: {
          category: string
          content: string
          created_at: string
          id: string
          metadata: NonNullable<Json>
          project_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          category: string
          content: string
          created_at?: string
          id?: string
          metadata?: NonNullable<Json>
          project_id: string
          user_id: string
        }
        Update: {
          category?: string
          content?: string
          created_at?: string
          id?: string
          metadata?: NonNullable<Json>
          project_id?: string
          user_id?: string
        }
        Relationships: []
      }
      project_monitoring_checks: {
        Row: {
          created_at: string
          detail: NonNullable<Json>
          health_score: number | null
          http_status: number | null
          id: string
          latency_ms: number | null
          project_id: string
          status: string
          target: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          detail?: NonNullable<Json>
          health_score?: number | null
          http_status?: number | null
          id?: string
          latency_ms?: number | null
          project_id: string
          status: string
          target: string
          user_id: string
        }
        Update: {
          created_at?: string
          detail?: NonNullable<Json>
          health_score?: number | null
          http_status?: number | null
          id?: string
          latency_ms?: number | null
          project_id?: string
          status?: string
          target?: string
          user_id?: string
        }
        Relationships: []
      }
      project_permissions: {
        Row: {
          created_at: string
          id: string
          member_id: string
          owner_id: string
          project_id: string
          role: string
          scopes: NonNullable<Json>
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          member_id: string
          owner_id: string
          project_id: string
          role?: string
          scopes?: NonNullable<Json>
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          member_id?: string
          owner_id?: string
          project_id?: string
          role?: string
          scopes?: NonNullable<Json>
          updated_at?: string
        }
        Relationships: []
      }
      project_quality_reports: {
        Row: {
          created_at: string
          decision: string
          dimensions: NonNullable<Json>
          evidence: NonNullable<Json>
          id: string
          project_id: string
          score: number
          user_id: string
          version_tested: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          decision?: string
          dimensions?: NonNullable<Json>
          evidence?: NonNullable<Json>
          id?: string
          project_id: string
          score?: number
          user_id: string
          version_tested?: string | null
        }
        Update: {
          created_at?: string
          decision?: string
          dimensions?: NonNullable<Json>
          evidence?: NonNullable<Json>
          id?: string
          project_id?: string
          score?: number
          user_id?: string
          version_tested?: string | null
        }
        Relationships: []
      }
      project_requirements: {
        Row: {
          acceptance_criteria: NonNullable<Json>
          created_at: string
          dependencies: NonNullable<Json>
          features: NonNullable<Json>
          id: string
          objective: string
          project_id: string
          risks: NonNullable<Json>
          rules: NonNullable<Json>
          source_prompt: string | null
          status: string
          title: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          acceptance_criteria?: NonNullable<Json>
          created_at?: string
          dependencies?: NonNullable<Json>
          features?: NonNullable<Json>
          id?: string
          objective?: string
          project_id: string
          risks?: NonNullable<Json>
          rules?: NonNullable<Json>
          source_prompt?: string | null
          status?: string
          title: string
          updated_at?: string
          user_id: string
        }
        Update: {
          acceptance_criteria?: NonNullable<Json>
          created_at?: string
          dependencies?: NonNullable<Json>
          features?: NonNullable<Json>
          id?: string
          objective?: string
          project_id?: string
          risks?: NonNullable<Json>
          rules?: NonNullable<Json>
          source_prompt?: string | null
          status?: string
          title?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      project_runtime_states: {
        Row: {
          last_synchronized_at: string | null
          project_id: string
          runtime_spec_hash: string
          runtime_spec_version: number
          runtime_status: string
          spec_hash: string
          spec_version: number
          tenant_id: string
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          last_synchronized_at?: string | null
          project_id: string
          runtime_spec_hash?: string
          runtime_spec_version?: number
          runtime_status?: string
          spec_hash?: string
          spec_version?: number
          tenant_id: string
          updated_at?: string | null
        }
        Update: {
          last_synchronized_at?: string | null
          project_id?: string
          runtime_spec_hash?: string
          runtime_spec_version?: number
          runtime_status?: string
          spec_hash?: string
          spec_version?: number
          tenant_id?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "project_runtime_states_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: true
            referencedRelation: "ai_builder_projects"
            referencedColumns: ["id"]
          },
        ]
      }
      project_settings: {
        Row: {
          auto_publish: boolean
          created_at: string
          preferences: NonNullable<Json>
          project_id: string
          seo: NonNullable<Json>
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          auto_publish?: boolean
          created_at?: string
          preferences?: NonNullable<Json>
          project_id: string
          seo?: NonNullable<Json>
          updated_at?: string
          user_id: string
        }
        Update: {
          auto_publish?: boolean
          created_at?: string
          preferences?: NonNullable<Json>
          project_id?: string
          seo?: NonNullable<Json>
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "project_settings_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: true
            referencedRelation: "ai_builder_projects"
            referencedColumns: ["id"]
          },
        ]
      }
      project_task_dependencies: {
        Row: {
          created_at: string
          depends_on_task_id: string
          id: string
          project_id: string
          task_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          depends_on_task_id: string
          id?: string
          project_id: string
          task_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          depends_on_task_id?: string
          id?: string
          project_id?: string
          task_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "project_task_dependencies_depends_on_task_id_fkey"
            columns: ["depends_on_task_id"]
            isOneToOne: false
            referencedRelation: "project_tasks"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "project_task_dependencies_task_id_fkey"
            columns: ["task_id"]
            isOneToOne: false
            referencedRelation: "project_tasks"
            referencedColumns: ["id"]
          },
        ]
      }
      project_tasks: {
        Row: {
          acceptance_criteria: NonNullable<Json>
          agent: string | null
          created_at: string
          error: string | null
          id: string
          impact: NonNullable<Json>
          layer: string
          objective: string
          project_id: string
          requirement_id: string | null
          result: Json | null
          risk: string
          state: string
          title: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          acceptance_criteria?: NonNullable<Json>
          agent?: string | null
          created_at?: string
          error?: string | null
          id?: string
          impact?: NonNullable<Json>
          layer?: string
          objective?: string
          project_id: string
          requirement_id?: string | null
          result?: Json | null
          risk?: string
          state?: string
          title: string
          updated_at?: string
          user_id: string
        }
        Update: {
          acceptance_criteria?: NonNullable<Json>
          agent?: string | null
          created_at?: string
          error?: string | null
          id?: string
          impact?: NonNullable<Json>
          layer?: string
          objective?: string
          project_id?: string
          requirement_id?: string | null
          result?: Json | null
          risk?: string
          state?: string
          title?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "project_tasks_requirement_id_fkey"
            columns: ["requirement_id"]
            isOneToOne: false
            referencedRelation: "project_requirements"
            referencedColumns: ["id"]
          },
        ]
      }
      project_test_runs: {
        Row: {
          created_at: string
          duration_ms: number | null
          feature: string
          id: string
          kind: string
          project_id: string
          result: NonNullable<Json>
          status: string
          user_id: string
          version_tested: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          duration_ms?: number | null
          feature: string
          id?: string
          kind: string
          project_id: string
          result?: NonNullable<Json>
          status: string
          user_id: string
          version_tested?: string | null
        }
        Update: {
          created_at?: string
          duration_ms?: number | null
          feature?: string
          id?: string
          kind?: string
          project_id?: string
          result?: NonNullable<Json>
          status?: string
          user_id?: string
          version_tested?: string | null
        }
        Relationships: []
      }
      project_transfers: {
        Row: {
          completed_at: string | null
          created_at: string
          failure_reason: string | null
          from_organization_id: string | null
          from_user_id: string
          id: string
          project_id: string
          snapshot: NonNullable<Json>
          status: string
          to_email: string
          to_organization_id: string | null
          to_user_id: string | null
        }
        ComputedFields: never
        Insert: {
          completed_at?: string | null
          created_at?: string
          failure_reason?: string | null
          from_organization_id?: string | null
          from_user_id: string
          id?: string
          project_id: string
          snapshot?: NonNullable<Json>
          status?: string
          to_email: string
          to_organization_id?: string | null
          to_user_id?: string | null
        }
        Update: {
          completed_at?: string | null
          created_at?: string
          failure_reason?: string | null
          from_organization_id?: string | null
          from_user_id?: string
          id?: string
          project_id?: string
          snapshot?: NonNullable<Json>
          status?: string
          to_email?: string
          to_organization_id?: string | null
          to_user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "project_transfers_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "ai_builder_projects"
            referencedColumns: ["id"]
          },
        ]
      }
      project_webhook_deliveries: {
        Row: {
          attempt: number
          created_at: string
          duration_ms: number | null
          error: string | null
          event: string
          http_status: number | null
          id: string
          payload: NonNullable<Json>
          status: string
          user_id: string
          webhook_id: string
        }
        ComputedFields: never
        Insert: {
          attempt?: number
          created_at?: string
          duration_ms?: number | null
          error?: string | null
          event: string
          http_status?: number | null
          id?: string
          payload?: NonNullable<Json>
          status: string
          user_id: string
          webhook_id: string
        }
        Update: {
          attempt?: number
          created_at?: string
          duration_ms?: number | null
          error?: string | null
          event?: string
          http_status?: number | null
          id?: string
          payload?: NonNullable<Json>
          status?: string
          user_id?: string
          webhook_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "project_webhook_deliveries_webhook_id_fkey"
            columns: ["webhook_id"]
            isOneToOne: false
            referencedRelation: "project_webhooks"
            referencedColumns: ["id"]
          },
        ]
      }
      project_webhooks: {
        Row: {
          created_at: string
          enabled: boolean
          events: NonNullable<Json>
          id: string
          last_delivered_at: string | null
          last_status: string | null
          max_retries: number
          name: string
          project_id: string | null
          secret: string
          updated_at: string
          url: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          enabled?: boolean
          events?: NonNullable<Json>
          id?: string
          last_delivered_at?: string | null
          last_status?: string | null
          max_retries?: number
          name: string
          project_id?: string | null
          secret?: string
          updated_at?: string
          url: string
          user_id: string
        }
        Update: {
          created_at?: string
          enabled?: boolean
          events?: NonNullable<Json>
          id?: string
          last_delivered_at?: string | null
          last_status?: string | null
          max_retries?: number
          name?: string
          project_id?: string | null
          secret?: string
          updated_at?: string
          url?: string
          user_id?: string
        }
        Relationships: []
      }
      projects: {
        Row: {
          color: string | null
          created_at: string
          icon: string | null
          id: string
          progress: number
          status: string
          title: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          color?: string | null
          created_at?: string
          icon?: string | null
          id?: string
          progress?: number
          status?: string
          title: string
          updated_at?: string
          user_id: string
        }
        Update: {
          color?: string | null
          created_at?: string
          icon?: string | null
          id?: string
          progress?: number
          status?: string
          title?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      published_site_versions: {
        Row: {
          created_at: string
          id: string
          project_id: string | null
          site_id: string
          spec: NonNullable<Json>
          thumbnail_url: string | null
          updated_at: string
          user_id: string
          version_number: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          project_id?: string | null
          site_id: string
          spec: NonNullable<Json>
          thumbnail_url?: string | null
          updated_at?: string
          user_id: string
          version_number?: number
        }
        Update: {
          created_at?: string
          id?: string
          project_id?: string | null
          site_id?: string
          spec?: NonNullable<Json>
          thumbnail_url?: string | null
          updated_at?: string
          user_id?: string
          version_number?: number
        }
        Relationships: [
          {
            foreignKeyName: "published_site_versions_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "ai_builder_projects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "published_site_versions_site_id_fkey"
            columns: ["site_id"]
            isOneToOne: false
            referencedRelation: "published_sites"
            referencedColumns: ["id"]
          },
        ]
      }
      published_sites: {
        Row: {
          created_at: string
          id: string
          is_published: boolean
          last_published_at: string | null
          primary_domain: string | null
          project_id: string | null
          publication_status: string
          publish_error: string | null
          published_at: string | null
          published_version_id: string | null
          slug: string
          spec: NonNullable<Json>
          thumbnail_url: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          is_published?: boolean
          last_published_at?: string | null
          primary_domain?: string | null
          project_id?: string | null
          publication_status?: string
          publish_error?: string | null
          published_at?: string | null
          published_version_id?: string | null
          slug: string
          spec: NonNullable<Json>
          thumbnail_url?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          is_published?: boolean
          last_published_at?: string | null
          primary_domain?: string | null
          project_id?: string | null
          publication_status?: string
          publish_error?: string | null
          published_at?: string | null
          published_version_id?: string | null
          slug?: string
          spec?: NonNullable<Json>
          thumbnail_url?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "published_sites_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "ai_builder_projects"
            referencedColumns: ["id"]
          },
        ]
      }
      px_credits: {
        Row: {
          balance: number
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          balance?: number
          updated_at?: string
          user_id: string
        }
        Update: {
          balance?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      px_leads: {
        Row: {
          address: string | null
          category: string | null
          created_at: string
          crm_status: string
          favorite: boolean
          hours: string[] | null
          id: string
          lat: number | null
          lng: number | null
          maps_url: string | null
          name: string
          notes: string | null
          phone: string | null
          place_id: string
          rating: number | null
          reviews: number | null
          score: number
          site_status: string
          tags: string[]
          updated_at: string
          user_id: string
          website: string | null
        }
        ComputedFields: never
        Insert: {
          address?: string | null
          category?: string | null
          created_at?: string
          crm_status?: string
          favorite?: boolean
          hours?: string[] | null
          id?: string
          lat?: number | null
          lng?: number | null
          maps_url?: string | null
          name: string
          notes?: string | null
          phone?: string | null
          place_id: string
          rating?: number | null
          reviews?: number | null
          score?: number
          site_status?: string
          tags?: string[]
          updated_at?: string
          user_id: string
          website?: string | null
        }
        Update: {
          address?: string | null
          category?: string | null
          created_at?: string
          crm_status?: string
          favorite?: boolean
          hours?: string[] | null
          id?: string
          lat?: number | null
          lng?: number | null
          maps_url?: string | null
          name?: string
          notes?: string | null
          phone?: string | null
          place_id?: string
          rating?: number | null
          reviews?: number | null
          score?: number
          site_status?: string
          tags?: string[]
          updated_at?: string
          user_id?: string
          website?: string | null
        }
        Relationships: []
      }
      px_searches: {
        Row: {
          cost: number
          created_at: string
          error: string | null
          id: string
          location: string | null
          query: string
          radius_km: number | null
          results: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          cost?: number
          created_at?: string
          error?: string | null
          id?: string
          location?: string | null
          query: string
          radius_km?: number | null
          results?: number
          user_id: string
        }
        Update: {
          cost?: number
          created_at?: string
          error?: string | null
          id?: string
          location?: string | null
          query?: string
          radius_km?: number | null
          results?: number
          user_id?: string
        }
        Relationships: []
      }
      release_approval_logs: {
        Row: {
          action: string
          approver_id: string | null
          approver_role: string | null
          created_at: string
          id: string
          metadata: NonNullable<Json>
          project_id: string
          reason: string | null
          release_id: string | null
          tenant_id: string
        }
        ComputedFields: never
        Insert: {
          action: string
          approver_id?: string | null
          approver_role?: string | null
          created_at?: string
          id?: string
          metadata?: NonNullable<Json>
          project_id: string
          reason?: string | null
          release_id?: string | null
          tenant_id: string
        }
        Update: {
          action?: string
          approver_id?: string | null
          approver_role?: string | null
          created_at?: string
          id?: string
          metadata?: NonNullable<Json>
          project_id?: string
          reason?: string | null
          release_id?: string | null
          tenant_id?: string
        }
        Relationships: []
      }
      resource_items: {
        Row: {
          category: string | null
          content: string | null
          created_at: string
          description: string | null
          id: string
          owner_id: string | null
          position: number
          section: string
          tags: string[] | null
          title: string
          tool: string | null
          updated_at: string
          url: string | null
        }
        ComputedFields: never
        Insert: {
          category?: string | null
          content?: string | null
          created_at?: string
          description?: string | null
          id?: string
          owner_id?: string | null
          position?: number
          section: string
          tags?: string[] | null
          title: string
          tool?: string | null
          updated_at?: string
          url?: string | null
        }
        Update: {
          category?: string | null
          content?: string | null
          created_at?: string
          description?: string | null
          id?: string
          owner_id?: string | null
          position?: number
          section?: string
          tags?: string[] | null
          title?: string
          tool?: string | null
          updated_at?: string
          url?: string | null
        }
        Relationships: []
      }
      resource_usage: {
        Row: {
          created_at: string
          cycle_end_at: string
          cycle_start_at: string
          id: string
          last_reset_at: string | null
          metadata: Json | null
          next_reset_at: string
          resource_key: string
          total_limit: number
          updated_at: string
          used_count: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          cycle_end_at: string
          cycle_start_at?: string
          id?: string
          last_reset_at?: string | null
          metadata?: Json | null
          next_reset_at: string
          resource_key: string
          total_limit?: number
          updated_at?: string
          used_count?: number
          user_id: string
        }
        Update: {
          created_at?: string
          cycle_end_at?: string
          cycle_start_at?: string
          id?: string
          last_reset_at?: string | null
          metadata?: Json | null
          next_reset_at?: string
          resource_key?: string
          total_limit?: number
          updated_at?: string
          used_count?: number
          user_id?: string
        }
        Relationships: []
      }
      saas_alert_rules: {
        Row: {
          created_at: string
          enabled: boolean
          id: string
          kind: string
          last_triggered_at: string | null
          metadata: NonNullable<Json>
          name: string
          organization_id: string
          project_id: string | null
          severity: string
          threshold: number
          updated_at: string
          window_minutes: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          enabled?: boolean
          id?: string
          kind?: string
          last_triggered_at?: string | null
          metadata?: NonNullable<Json>
          name: string
          organization_id: string
          project_id?: string | null
          severity?: string
          threshold?: number
          updated_at?: string
          window_minutes?: number
        }
        Update: {
          created_at?: string
          enabled?: boolean
          id?: string
          kind?: string
          last_triggered_at?: string | null
          metadata?: NonNullable<Json>
          name?: string
          organization_id?: string
          project_id?: string | null
          severity?: string
          threshold?: number
          updated_at?: string
          window_minutes?: number
        }
        Relationships: []
      }
      saas_component_feedback: {
        Row: {
          comment: string | null
          component: string
          context: NonNullable<Json>
          created_at: string
          flow: string | null
          id: string
          module: string | null
          organization_id: string
          page: string | null
          project_id: string | null
          reasons: string[]
          saas_user_id: string | null
          sentiment: string
          version: string | null
        }
        ComputedFields: never
        Insert: {
          comment?: string | null
          component: string
          context?: NonNullable<Json>
          created_at?: string
          flow?: string | null
          id?: string
          module?: string | null
          organization_id: string
          page?: string | null
          project_id?: string | null
          reasons?: string[]
          saas_user_id?: string | null
          sentiment?: string
          version?: string | null
        }
        Update: {
          comment?: string | null
          component?: string
          context?: NonNullable<Json>
          created_at?: string
          flow?: string | null
          id?: string
          module?: string | null
          organization_id?: string
          page?: string | null
          project_id?: string | null
          reasons?: string[]
          saas_user_id?: string | null
          sentiment?: string
          version?: string | null
        }
        Relationships: []
      }
      saas_deployments: {
        Row: {
          actor_id: string | null
          created_at: string
          gates: NonNullable<Json>
          id: string
          organization_id: string
          project_id: string
          published_at: string | null
          release_id: string
          rollback_reason: string | null
          rollback_version: number | null
          spec_snapshot: Json | null
          status: string
          updated_at: string
          version: number
        }
        ComputedFields: never
        Insert: {
          actor_id?: string | null
          created_at?: string
          gates?: NonNullable<Json>
          id?: string
          organization_id: string
          project_id: string
          published_at?: string | null
          release_id: string
          rollback_reason?: string | null
          rollback_version?: number | null
          spec_snapshot?: Json | null
          status?: string
          updated_at?: string
          version?: number
        }
        Update: {
          actor_id?: string | null
          created_at?: string
          gates?: NonNullable<Json>
          id?: string
          organization_id?: string
          project_id?: string
          published_at?: string | null
          release_id?: string
          rollback_reason?: string | null
          rollback_version?: number | null
          spec_snapshot?: Json | null
          status?: string
          updated_at?: string
          version?: number
        }
        Relationships: []
      }
      saas_domain_routes: {
        Row: {
          active_release_id: string | null
          created_at: string
          domain: string
          environment_id: string
          id: string
          project_id: string
          ssl_status: string
          status: string
          tenant_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active_release_id?: string | null
          created_at?: string
          domain: string
          environment_id?: string
          id?: string
          project_id: string
          ssl_status?: string
          status?: string
          tenant_id: string
          updated_at?: string
        }
        Update: {
          active_release_id?: string | null
          created_at?: string
          domain?: string
          environment_id?: string
          id?: string
          project_id?: string
          ssl_status?: string
          status?: string
          tenant_id?: string
          updated_at?: string
        }
        Relationships: []
      }
      saas_domains: {
        Row: {
          created_at: string
          domain: string
          id: string
          is_primary: boolean
          kind: string
          last_checked_at: string | null
          project_id: string
          ssl_status: string
          tenant_id: string
          updated_at: string
          verification_status: string
          verification_token: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          domain: string
          id?: string
          is_primary?: boolean
          kind?: string
          last_checked_at?: string | null
          project_id: string
          ssl_status?: string
          tenant_id: string
          updated_at?: string
          verification_status?: string
          verification_token?: string
        }
        Update: {
          created_at?: string
          domain?: string
          id?: string
          is_primary?: boolean
          kind?: string
          last_checked_at?: string | null
          project_id?: string
          ssl_status?: string
          tenant_id?: string
          updated_at?: string
          verification_status?: string
          verification_token?: string
        }
        Relationships: []
      }
      saas_entity_defs: {
        Row: {
          automations: NonNullable<Json>
          created_at: string
          display_name: string
          entity_key: string
          entity_storage_type: string
          fields: NonNullable<Json>
          icon: string | null
          id: string
          image_gen: NonNullable<Json>
          kpis: NonNullable<Json>
          module: string | null
          organization_id: string
          owner_id: string
          physical_table: string | null
          project_id: string
          relations: NonNullable<Json>
          tenant_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          automations?: NonNullable<Json>
          created_at?: string
          display_name: string
          entity_key: string
          entity_storage_type?: string
          fields?: NonNullable<Json>
          icon?: string | null
          id?: string
          image_gen?: NonNullable<Json>
          kpis?: NonNullable<Json>
          module?: string | null
          organization_id: string
          owner_id: string
          physical_table?: string | null
          project_id: string
          relations?: NonNullable<Json>
          tenant_id: string
          updated_at?: string
        }
        Update: {
          automations?: NonNullable<Json>
          created_at?: string
          display_name?: string
          entity_key?: string
          entity_storage_type?: string
          fields?: NonNullable<Json>
          icon?: string | null
          id?: string
          image_gen?: NonNullable<Json>
          kpis?: NonNullable<Json>
          module?: string | null
          organization_id?: string
          owner_id?: string
          physical_table?: string | null
          project_id?: string
          relations?: NonNullable<Json>
          tenant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "saas_entity_defs_org_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "saas_entity_defs_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "ai_builder_projects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "saas_entity_defs_tenant_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      saas_environments: {
        Row: {
          created_at: string
          environment_key: string
          id: string
          is_sandbox: boolean
          kind: string
          metadata: NonNullable<Json>
          project_id: string
          source_environment_id: string | null
          tenant_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          environment_key: string
          id?: string
          is_sandbox?: boolean
          kind?: string
          metadata?: NonNullable<Json>
          project_id: string
          source_environment_id?: string | null
          tenant_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          environment_key?: string
          id?: string
          is_sandbox?: boolean
          kind?: string
          metadata?: NonNullable<Json>
          project_id?: string
          source_environment_id?: string | null
          tenant_id?: string
          updated_at?: string
        }
        Relationships: []
      }
      saas_error_logs: {
        Row: {
          component: string | null
          created_at: string
          error_code: string
          id: string
          metadata: NonNullable<Json>
          organization_id: string
          project_id: string
          route: string | null
          runtime_trace_id: string | null
          stack: string | null
          tenant_id: string
        }
        ComputedFields: never
        Insert: {
          component?: string | null
          created_at?: string
          error_code?: string
          id?: string
          metadata?: NonNullable<Json>
          organization_id: string
          project_id: string
          route?: string | null
          runtime_trace_id?: string | null
          stack?: string | null
          tenant_id: string
        }
        Update: {
          component?: string | null
          created_at?: string
          error_code?: string
          id?: string
          metadata?: NonNullable<Json>
          organization_id?: string
          project_id?: string
          route?: string | null
          runtime_trace_id?: string | null
          stack?: string | null
          tenant_id?: string
        }
        Relationships: []
      }
      saas_events: {
        Row: {
          created_at: string
          effects: NonNullable<Json>
          event_type: string
          id: string
          organization_id: string
          owner_id: string
          payload: NonNullable<Json>
          project_id: string
          source_entity: string
          source_record_id: string | null
          tenant_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          effects?: NonNullable<Json>
          event_type: string
          id?: string
          organization_id: string
          owner_id: string
          payload?: NonNullable<Json>
          project_id: string
          source_entity: string
          source_record_id?: string | null
          tenant_id: string
        }
        Update: {
          created_at?: string
          effects?: NonNullable<Json>
          event_type?: string
          id?: string
          organization_id?: string
          owner_id?: string
          payload?: NonNullable<Json>
          project_id?: string
          source_entity?: string
          source_record_id?: string | null
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "saas_events_org_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "saas_events_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "ai_builder_projects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "saas_events_tenant_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      saas_evolution_recommendations: {
        Row: {
          audit: NonNullable<Json>
          created_at: string
          evidence: string[]
          id: string
          impact: string | null
          organization_id: string
          priority: string
          project_id: string | null
          responsible_agent: string
          result: NonNullable<Json>
          status: string
          title: string
          updated_at: string
          why: string
        }
        ComputedFields: never
        Insert: {
          audit?: NonNullable<Json>
          created_at?: string
          evidence?: string[]
          id?: string
          impact?: string | null
          organization_id: string
          priority?: string
          project_id?: string | null
          responsible_agent?: string
          result?: NonNullable<Json>
          status?: string
          title: string
          updated_at?: string
          why: string
        }
        Update: {
          audit?: NonNullable<Json>
          created_at?: string
          evidence?: string[]
          id?: string
          impact?: string | null
          organization_id?: string
          priority?: string
          project_id?: string | null
          responsible_agent?: string
          result?: NonNullable<Json>
          status?: string
          title?: string
          updated_at?: string
          why?: string
        }
        Relationships: []
      }
      saas_health_checks: {
        Row: {
          created_at: string
          database_status: string
          details: NonNullable<Json>
          errors: NonNullable<Json>
          frontend_status: string
          id: string
          last_check: string
          latency: number
          organization_id: string
          project_id: string
          release_id: string | null
          runtime_status: string
          status: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          database_status?: string
          details?: NonNullable<Json>
          errors?: NonNullable<Json>
          frontend_status?: string
          id?: string
          last_check?: string
          latency?: number
          organization_id: string
          project_id: string
          release_id?: string | null
          runtime_status?: string
          status?: string
        }
        Update: {
          created_at?: string
          database_status?: string
          details?: NonNullable<Json>
          errors?: NonNullable<Json>
          frontend_status?: string
          id?: string
          last_check?: string
          latency?: number
          organization_id?: string
          project_id?: string
          release_id?: string | null
          runtime_status?: string
          status?: string
        }
        Relationships: []
      }
      saas_health_snapshots: {
        Row: {
          created_at: string
          id: string
          manifest: NonNullable<Json>
          organization_id: string
          project_id: string | null
          score: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          manifest?: NonNullable<Json>
          organization_id: string
          project_id?: string | null
          score?: number
        }
        Update: {
          created_at?: string
          id?: string
          manifest?: NonNullable<Json>
          organization_id?: string
          project_id?: string | null
          score?: number
        }
        Relationships: []
      }
      saas_invitations: {
        Row: {
          accepted_at: string | null
          created_at: string
          email: string
          expires_at: string
          id: string
          invited_by: string | null
          name: string | null
          organization_id: string
          permissions: NonNullable<Json>
          role: string
          status: string
          tenant_id: string
          token: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          accepted_at?: string | null
          created_at?: string
          email: string
          expires_at: string
          id?: string
          invited_by?: string | null
          name?: string | null
          organization_id: string
          permissions?: NonNullable<Json>
          role?: string
          status?: string
          tenant_id: string
          token: string
          updated_at?: string
        }
        Update: {
          accepted_at?: string | null
          created_at?: string
          email?: string
          expires_at?: string
          id?: string
          invited_by?: string | null
          name?: string | null
          organization_id?: string
          permissions?: NonNullable<Json>
          role?: string
          status?: string
          tenant_id?: string
          token?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "saas_invitations_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "saas_invitations_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      saas_kpi_snapshots: {
        Row: {
          computed_at: string
          id: string
          kpi_key: string
          meta: NonNullable<Json>
          organization_id: string
          owner_id: string
          project_id: string
          tenant_id: string
          value: number
        }
        ComputedFields: never
        Insert: {
          computed_at?: string
          id?: string
          kpi_key: string
          meta?: NonNullable<Json>
          organization_id: string
          owner_id: string
          project_id: string
          tenant_id: string
          value?: number
        }
        Update: {
          computed_at?: string
          id?: string
          kpi_key?: string
          meta?: NonNullable<Json>
          organization_id?: string
          owner_id?: string
          project_id?: string
          tenant_id?: string
          value?: number
        }
        Relationships: [
          {
            foreignKeyName: "saas_kpi_org_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "saas_kpi_snapshots_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "ai_builder_projects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "saas_kpi_tenant_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      saas_migration_backups: {
        Row: {
          created_at: string
          error: string | null
          id: string
          migration_hash: string | null
          project_id: string
          restored_at: string | null
          snapshot: NonNullable<Json>
          status: string
          table_prefix: string | null
          tenant_id: string | null
          updated_at: string
          version: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          error?: string | null
          id?: string
          migration_hash?: string | null
          project_id: string
          restored_at?: string | null
          snapshot?: NonNullable<Json>
          status?: string
          table_prefix?: string | null
          tenant_id?: string | null
          updated_at?: string
          version: number
        }
        Update: {
          created_at?: string
          error?: string | null
          id?: string
          migration_hash?: string | null
          project_id?: string
          restored_at?: string | null
          snapshot?: NonNullable<Json>
          status?: string
          table_prefix?: string | null
          tenant_id?: string | null
          updated_at?: string
          version?: number
        }
        Relationships: []
      }
      saas_observability_events: {
        Row: {
          actor_id: string | null
          created_at: string
          event_type: string
          id: string
          message: string
          metadata: NonNullable<Json>
          organization_id: string
          project_id: string
          runtime_trace_id: string | null
          severity: string
          source: string
          tenant_id: string
        }
        ComputedFields: never
        Insert: {
          actor_id?: string | null
          created_at?: string
          event_type?: string
          id?: string
          message?: string
          metadata?: NonNullable<Json>
          organization_id: string
          project_id: string
          runtime_trace_id?: string | null
          severity?: string
          source?: string
          tenant_id: string
        }
        Update: {
          actor_id?: string | null
          created_at?: string
          event_type?: string
          id?: string
          message?: string
          metadata?: NonNullable<Json>
          organization_id?: string
          project_id?: string
          runtime_trace_id?: string | null
          severity?: string
          source?: string
          tenant_id?: string
        }
        Relationships: []
      }
      saas_operation_logs: {
        Row: {
          actor_id: string | null
          created_at: string
          id: string
          message: string | null
          metadata: NonNullable<Json>
          operation: string
          project_id: string
          release_id: string | null
          status: string
          tenant_id: string
        }
        ComputedFields: never
        Insert: {
          actor_id?: string | null
          created_at?: string
          id?: string
          message?: string | null
          metadata?: NonNullable<Json>
          operation: string
          project_id: string
          release_id?: string | null
          status?: string
          tenant_id: string
        }
        Update: {
          actor_id?: string | null
          created_at?: string
          id?: string
          message?: string | null
          metadata?: NonNullable<Json>
          operation?: string
          project_id?: string
          release_id?: string | null
          status?: string
          tenant_id?: string
        }
        Relationships: []
      }
      saas_records: {
        Row: {
          created_at: string
          data: NonNullable<Json>
          entity_key: string
          environment_id: string
          id: string
          organization_id: string
          owner_id: string
          project_id: string
          search_text: string | null
          status: string
          tags: string[]
          tenant_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          data?: NonNullable<Json>
          entity_key: string
          environment_id?: string
          id?: string
          organization_id: string
          owner_id: string
          project_id: string
          search_text?: string | null
          status?: string
          tags?: string[]
          tenant_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          data?: NonNullable<Json>
          entity_key?: string
          environment_id?: string
          id?: string
          organization_id?: string
          owner_id?: string
          project_id?: string
          search_text?: string | null
          status?: string
          tags?: string[]
          tenant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "saas_records_org_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "saas_records_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "ai_builder_projects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "saas_records_tenant_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      saas_releases: {
        Row: {
          build_hash: string | null
          created_at: string
          created_by: string | null
          environment: string
          gates: NonNullable<Json>
          id: string
          manifest: NonNullable<Json>
          notes: string | null
          project_id: string
          published_at: string | null
          rollback_of: number | null
          runtime_version: string | null
          schema_version: number | null
          status: string
          tenant_id: string
          updated_at: string
          version: number
        }
        ComputedFields: never
        Insert: {
          build_hash?: string | null
          created_at?: string
          created_by?: string | null
          environment?: string
          gates?: NonNullable<Json>
          id?: string
          manifest?: NonNullable<Json>
          notes?: string | null
          project_id: string
          published_at?: string | null
          rollback_of?: number | null
          runtime_version?: string | null
          schema_version?: number | null
          status?: string
          tenant_id: string
          updated_at?: string
          version: number
        }
        Update: {
          build_hash?: string | null
          created_at?: string
          created_by?: string | null
          environment?: string
          gates?: NonNullable<Json>
          id?: string
          manifest?: NonNullable<Json>
          notes?: string | null
          project_id?: string
          published_at?: string | null
          rollback_of?: number | null
          runtime_version?: string | null
          schema_version?: number | null
          status?: string
          tenant_id?: string
          updated_at?: string
          version?: number
        }
        Relationships: []
      }
      saas_roles: {
        Row: {
          created_at: string
          id: string
          is_system: boolean
          label: string | null
          name: string
          organization_id: string
          permissions: NonNullable<Json>
          tenant_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          is_system?: boolean
          label?: string | null
          name: string
          organization_id: string
          permissions?: NonNullable<Json>
          tenant_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          is_system?: boolean
          label?: string | null
          name?: string
          organization_id?: string
          permissions?: NonNullable<Json>
          tenant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "saas_roles_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "saas_roles_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      saas_schema_versions: {
        Row: {
          created_at: string
          created_tables: string[]
          error: string | null
          executed_at: string | null
          id: string
          migration_hash: string
          organization_id: string | null
          project_id: string
          rollback_available: boolean
          statements: NonNullable<Json>
          status: string
          table_prefix: string
          updated_at: string
          version: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_tables?: string[]
          error?: string | null
          executed_at?: string | null
          id?: string
          migration_hash: string
          organization_id?: string | null
          project_id: string
          rollback_available?: boolean
          statements?: NonNullable<Json>
          status?: string
          table_prefix: string
          updated_at?: string
          version: number
        }
        Update: {
          created_at?: string
          created_tables?: string[]
          error?: string | null
          executed_at?: string | null
          id?: string
          migration_hash?: string
          organization_id?: string | null
          project_id?: string
          rollback_available?: boolean
          statements?: NonNullable<Json>
          status?: string
          table_prefix?: string
          updated_at?: string
          version?: number
        }
        Relationships: []
      }
      saas_usage_signals: {
        Row: {
          created_at: string
          id: string
          kind: string
          metadata: NonNullable<Json>
          organization_id: string
          project_id: string | null
          target: string
          value: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          kind: string
          metadata?: NonNullable<Json>
          organization_id: string
          project_id?: string | null
          target: string
          value?: number
        }
        Update: {
          created_at?: string
          id?: string
          kind?: string
          metadata?: NonNullable<Json>
          organization_id?: string
          project_id?: string | null
          target?: string
          value?: number
        }
        Relationships: []
      }
      saas_user_invites: {
        Row: {
          accepted_at: string | null
          created_at: string
          email: string
          expires_at: string
          id: string
          organization_id: string
          permissions: NonNullable<Json>
          role: string
          status: string
          token: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          accepted_at?: string | null
          created_at?: string
          email: string
          expires_at: string
          id?: string
          organization_id: string
          permissions?: NonNullable<Json>
          role?: string
          status?: string
          token: string
          updated_at?: string
        }
        Update: {
          accepted_at?: string | null
          created_at?: string
          email?: string
          expires_at?: string
          id?: string
          organization_id?: string
          permissions?: NonNullable<Json>
          role?: string
          status?: string
          token?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "saas_user_invites_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      saas_user_sessions: {
        Row: {
          created_at: string
          expires_at: string
          id: string
          organization_id: string
          revoked_at: string | null
          token_reference: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          expires_at: string
          id?: string
          organization_id: string
          revoked_at?: string | null
          token_reference: string
          user_id: string
        }
        Update: {
          created_at?: string
          expires_at?: string
          id?: string
          organization_id?: string
          revoked_at?: string | null
          token_reference?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "saas_user_sessions_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "saas_user_sessions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "saas_users"
            referencedColumns: ["id"]
          },
        ]
      }
      saas_users: {
        Row: {
          auth_reference: string | null
          auth_user_id: string | null
          created_at: string
          email: string
          environment_id: string
          id: string
          metadata: NonNullable<Json>
          name: string | null
          organization_id: string
          permissions: NonNullable<Json>
          role: string
          status: string
          tenant_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          auth_reference?: string | null
          auth_user_id?: string | null
          created_at?: string
          email: string
          environment_id?: string
          id?: string
          metadata?: NonNullable<Json>
          name?: string | null
          organization_id: string
          permissions?: NonNullable<Json>
          role?: string
          status?: string
          tenant_id: string
          updated_at?: string
        }
        Update: {
          auth_reference?: string | null
          auth_user_id?: string | null
          created_at?: string
          email?: string
          environment_id?: string
          id?: string
          metadata?: NonNullable<Json>
          name?: string | null
          organization_id?: string
          permissions?: NonNullable<Json>
          role?: string
          status?: string
          tenant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "saas_users_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "saas_users_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      security_audit_log: {
        Row: {
          actor_id: string | null
          created_at: string
          details: NonNullable<Json>
          event: string
          id: string
          ip_masked: string | null
          outcome: string
          resource: string | null
          resource_id: string | null
          severity: string
        }
        ComputedFields: never
        Insert: {
          actor_id?: string | null
          created_at?: string
          details?: NonNullable<Json>
          event: string
          id?: string
          ip_masked?: string | null
          outcome?: string
          resource?: string | null
          resource_id?: string | null
          severity?: string
        }
        Update: {
          actor_id?: string | null
          created_at?: string
          details?: NonNullable<Json>
          event?: string
          id?: string
          ip_masked?: string | null
          outcome?: string
          resource?: string | null
          resource_id?: string | null
          severity?: string
        }
        Relationships: []
      }
      security_events: {
        Row: {
          actor_id: string | null
          created_at: string
          event: string
          id: string
          ip: string | null
          metadata: NonNullable<Json>
          severity: string
          target_user_id: string | null
          user_agent: string | null
        }
        ComputedFields: never
        Insert: {
          actor_id?: string | null
          created_at?: string
          event: string
          id?: string
          ip?: string | null
          metadata?: NonNullable<Json>
          severity?: string
          target_user_id?: string | null
          user_agent?: string | null
        }
        Update: {
          actor_id?: string | null
          created_at?: string
          event?: string
          id?: string
          ip?: string | null
          metadata?: NonNullable<Json>
          severity?: string
          target_user_id?: string | null
          user_agent?: string | null
        }
        Relationships: []
      }
      signup_ip_accounts: {
        Row: {
          created_at: string
          device_hash: string | null
          id: string
          ip_hash: string
          request_id: string | null
          route: string
          status: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          device_hash?: string | null
          id?: string
          ip_hash: string
          request_id?: string | null
          route?: string
          status?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          device_hash?: string | null
          id?: string
          ip_hash?: string
          request_id?: string | null
          route?: string
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      signup_ip_audit: {
        Row: {
          account_count: number | null
          created_at: string
          device_hash: string | null
          id: string
          ip_hash: string
          reason: string | null
          request_id: string | null
          result: string
          route: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          account_count?: number | null
          created_at?: string
          device_hash?: string | null
          id?: string
          ip_hash: string
          reason?: string | null
          request_id?: string | null
          result: string
          route?: string
          user_id?: string | null
        }
        Update: {
          account_count?: number | null
          created_at?: string
          device_hash?: string | null
          id?: string
          ip_hash?: string
          reason?: string | null
          request_id?: string | null
          result?: string
          route?: string
          user_id?: string | null
        }
        Relationships: []
      }
      signup_ip_claims: {
        Row: {
          claim_hash: string
          consumed_at: string | null
          created_at: string
          device_hash: string | null
          expires_at: string
          id: string
          ip_hash: string
          request_id: string | null
          route: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          claim_hash: string
          consumed_at?: string | null
          created_at?: string
          device_hash?: string | null
          expires_at: string
          id?: string
          ip_hash: string
          request_id?: string | null
          route?: string
          user_id?: string | null
        }
        Update: {
          claim_hash?: string
          consumed_at?: string | null
          created_at?: string
          device_hash?: string | null
          expires_at?: string
          id?: string
          ip_hash?: string
          request_id?: string | null
          route?: string
          user_id?: string | null
        }
        Relationships: []
      }
      site_leads: {
        Row: {
          created_at: string
          email: string | null
          id: string
          ip_hash: string | null
          message: string | null
          name: string
          owner_id: string
          page_url: string | null
          phone: string | null
          site_id: string
          source: string
          updated_at: string
          user_agent: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email?: string | null
          id?: string
          ip_hash?: string | null
          message?: string | null
          name: string
          owner_id: string
          page_url?: string | null
          phone?: string | null
          site_id: string
          source?: string
          updated_at?: string
          user_agent?: string | null
        }
        Update: {
          created_at?: string
          email?: string | null
          id?: string
          ip_hash?: string | null
          message?: string | null
          name?: string
          owner_id?: string
          page_url?: string | null
          phone?: string | null
          site_id?: string
          source?: string
          updated_at?: string
          user_agent?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "site_leads_site_id_fkey"
            columns: ["site_id"]
            isOneToOne: false
            referencedRelation: "published_sites"
            referencedColumns: ["id"]
          },
        ]
      }
      social_account_tokens: {
        Row: {
          access_token_ciphertext: string
          account_id: string
          created_at: string
          expires_at: string | null
          external_user_id: string | null
          refresh_token_ciphertext: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          access_token_ciphertext: string
          account_id: string
          created_at?: string
          expires_at?: string | null
          external_user_id?: string | null
          refresh_token_ciphertext?: string | null
          updated_at?: string
        }
        Update: {
          access_token_ciphertext?: string
          account_id?: string
          created_at?: string
          expires_at?: string | null
          external_user_id?: string | null
          refresh_token_ciphertext?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "social_account_tokens_account_id_fkey"
            columns: ["account_id"]
            isOneToOne: true
            referencedRelation: "social_accounts"
            referencedColumns: ["id"]
          },
        ]
      }
      social_accounts: {
        Row: {
          created_at: string
          handle: string
          id: string
          platform: string
          status: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          handle: string
          id?: string
          platform: string
          status?: string
          user_id: string
        }
        Update: {
          created_at?: string
          handle?: string
          id?: string
          platform?: string
          status?: string
          user_id?: string
        }
        Relationships: []
      }
      social_automation_events: {
        Row: {
          automation_id: string
          created_at: string
          details: NonNullable<Json>
          event_type: string
          id: string
          platform: string | null
          summary: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          automation_id: string
          created_at?: string
          details?: NonNullable<Json>
          event_type: string
          id?: string
          platform?: string | null
          summary: string
          user_id: string
        }
        Update: {
          automation_id?: string
          created_at?: string
          details?: NonNullable<Json>
          event_type?: string
          id?: string
          platform?: string | null
          summary?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "social_automation_events_automation_id_fkey"
            columns: ["automation_id"]
            isOneToOne: false
            referencedRelation: "social_automations"
            referencedColumns: ["id"]
          },
        ]
      }
      social_automations: {
        Row: {
          account_ids: string[]
          config: NonNullable<Json>
          created_at: string
          creative_ids: string[]
          cursor: number
          frequency: string
          id: string
          last_run_at: string | null
          name: string
          next_run_at: string | null
          run_at: string | null
          same_config: boolean
          status: string
          times: string[]
          timezone: string
          updated_at: string
          user_id: string
          weekdays: number[]
        }
        ComputedFields: never
        Insert: {
          account_ids?: string[]
          config?: NonNullable<Json>
          created_at?: string
          creative_ids?: string[]
          cursor?: number
          frequency?: string
          id?: string
          last_run_at?: string | null
          name: string
          next_run_at?: string | null
          run_at?: string | null
          same_config?: boolean
          status?: string
          times?: string[]
          timezone?: string
          updated_at?: string
          user_id: string
          weekdays?: number[]
        }
        Update: {
          account_ids?: string[]
          config?: NonNullable<Json>
          created_at?: string
          creative_ids?: string[]
          cursor?: number
          frequency?: string
          id?: string
          last_run_at?: string | null
          name?: string
          next_run_at?: string | null
          run_at?: string | null
          same_config?: boolean
          status?: string
          times?: string[]
          timezone?: string
          updated_at?: string
          user_id?: string
          weekdays?: number[]
        }
        Relationships: []
      }
      social_publish_runs: {
        Row: {
          account_id: string | null
          automation_id: string
          created_at: string
          creative_id: string | null
          error: string | null
          external_url: string | null
          handle: string | null
          id: string
          idempotency_key: string
          platform: string
          scheduled_for: string
          status: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          account_id?: string | null
          automation_id: string
          created_at?: string
          creative_id?: string | null
          error?: string | null
          external_url?: string | null
          handle?: string | null
          id?: string
          idempotency_key: string
          platform: string
          scheduled_for: string
          status: string
          user_id: string
        }
        Update: {
          account_id?: string | null
          automation_id?: string
          created_at?: string
          creative_id?: string | null
          error?: string | null
          external_url?: string | null
          handle?: string | null
          id?: string
          idempotency_key?: string
          platform?: string
          scheduled_for?: string
          status?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "social_publish_runs_automation_id_fkey"
            columns: ["automation_id"]
            isOneToOne: false
            referencedRelation: "social_automations"
            referencedColumns: ["id"]
          },
        ]
      }
      subscriptions: {
        Row: {
          amount_cents: number
          cancel_at_period_end: boolean
          canceled_at: string | null
          created_at: string
          currency: string
          current_period_end: string | null
          current_period_start: string | null
          id: string
          plan_slug: string
          provider: string
          provider_customer_id: string | null
          provider_subscription_id: string | null
          status: string
          terms_accepted_at: string | null
          terms_version: string | null
          trial_ends_at: string | null
          trial_started_at: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          amount_cents?: number
          cancel_at_period_end?: boolean
          canceled_at?: string | null
          created_at?: string
          currency?: string
          current_period_end?: string | null
          current_period_start?: string | null
          id?: string
          plan_slug?: string
          provider?: string
          provider_customer_id?: string | null
          provider_subscription_id?: string | null
          status?: string
          terms_accepted_at?: string | null
          terms_version?: string | null
          trial_ends_at?: string | null
          trial_started_at?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          amount_cents?: number
          cancel_at_period_end?: boolean
          canceled_at?: string | null
          created_at?: string
          currency?: string
          current_period_end?: string | null
          current_period_start?: string | null
          id?: string
          plan_slug?: string
          provider?: string
          provider_customer_id?: string | null
          provider_subscription_id?: string | null
          status?: string
          terms_accepted_at?: string | null
          terms_version?: string | null
          trial_ends_at?: string | null
          trial_started_at?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      sx_v202a73dc439_clientes: {
        Row: {
          cpf: string | null
          created_at: string
          e_mail: string | null
          endereco: string | null
          id: string
          nome: string
          telefone: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          cpf?: string | null
          created_at?: string
          e_mail?: string | null
          endereco?: string | null
          id?: string
          nome: string
          telefone?: string | null
          user_id?: string
        }
        Update: {
          cpf?: string | null
          created_at?: string
          e_mail?: string | null
          endereco?: string | null
          id?: string
          nome?: string
          telefone?: string | null
          user_id?: string
        }
        Relationships: []
      }
      sx_v202a73dc439_consultas_medicas: {
        Row: {
          created_at: string
          data: string | null
          diagnostico: string | null
          horario: string | null
          id: string
          pet_atendido: string
          status: string | null
          user_id: string
          valor_da_consulta: number | null
          veterinario: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          data?: string | null
          diagnostico?: string | null
          horario?: string | null
          id?: string
          pet_atendido: string
          status?: string | null
          user_id?: string
          valor_da_consulta?: number | null
          veterinario?: string | null
        }
        Update: {
          created_at?: string
          data?: string | null
          diagnostico?: string | null
          horario?: string | null
          id?: string
          pet_atendido?: string
          status?: string | null
          user_id?: string
          valor_da_consulta?: number | null
          veterinario?: string | null
        }
        Relationships: []
      }
      sx_v202a73dc439_medicamentos: {
        Row: {
          created_at: string
          estoque_atual: number | null
          id: string
          nome_comercial: string
          preco_de_venda: number | null
          principio_ativo: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          estoque_atual?: number | null
          id?: string
          nome_comercial: string
          preco_de_venda?: number | null
          principio_ativo?: string | null
          user_id?: string
        }
        Update: {
          created_at?: string
          estoque_atual?: number | null
          id?: string
          nome_comercial?: string
          preco_de_venda?: number | null
          principio_ativo?: string | null
          user_id?: string
        }
        Relationships: []
      }
      sx_v202a73dc439_pacientes_pets: {
        Row: {
          created_at: string
          especie: string | null
          id: string
          idade: number | null
          nome: string
          peso: string | null
          raca: string | null
          tutor_responsavel: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          especie?: string | null
          id?: string
          idade?: number | null
          nome: string
          peso?: string | null
          raca?: string | null
          tutor_responsavel?: string | null
          user_id?: string
        }
        Update: {
          created_at?: string
          especie?: string | null
          id?: string
          idade?: number | null
          nome?: string
          peso?: string | null
          raca?: string | null
          tutor_responsavel?: string | null
          user_id?: string
        }
        Relationships: []
      }
      sx_v202a73dc439_vendas_de_balcao: {
        Row: {
          cliente: string
          created_at: string
          data: string | null
          forma_de_pagamento: string | null
          id: string
          total_da_venda: number | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          cliente: string
          created_at?: string
          data?: string | null
          forma_de_pagamento?: string | null
          id?: string
          total_da_venda?: number | null
          user_id?: string
        }
        Update: {
          cliente?: string
          created_at?: string
          data?: string | null
          forma_de_pagamento?: string | null
          id?: string
          total_da_venda?: number | null
          user_id?: string
        }
        Relationships: []
      }
      sx_v205d1536eef_agendamentos: {
        Row: {
          created_at: string
          data_e_hora: string
          id: string
          responsavel: string | null
          status: string
          titulo: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          data_e_hora: string
          id?: string
          responsavel?: string | null
          status: string
          titulo: string
          user_id?: string
        }
        Update: {
          created_at?: string
          data_e_hora?: string
          id?: string
          responsavel?: string | null
          status?: string
          titulo?: string
          user_id?: string
        }
        Relationships: []
      }
      sx_v205d1536eef_chamados: {
        Row: {
          assunto: string
          created_at: string
          descricao: string | null
          id: string
          prioridade: string
          status: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          assunto: string
          created_at?: string
          descricao?: string | null
          id?: string
          prioridade: string
          status: string
          user_id?: string
        }
        Update: {
          assunto?: string
          created_at?: string
          descricao?: string | null
          id?: string
          prioridade?: string
          status?: string
          user_id?: string
        }
        Relationships: []
      }
      sx_v205d1536eef_clientes: {
        Row: {
          created_at: string
          e_mail: string | null
          id: string
          nome: string
          status: string
          telefone: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          e_mail?: string | null
          id?: string
          nome: string
          status: string
          telefone?: string | null
          user_id?: string
        }
        Update: {
          created_at?: string
          e_mail?: string | null
          id?: string
          nome?: string
          status?: string
          telefone?: string | null
          user_id?: string
        }
        Relationships: []
      }
      sx_v205d1536eef_equipe: {
        Row: {
          cargo: string | null
          created_at: string
          e_mail: string | null
          id: string
          nome: string
          status: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          cargo?: string | null
          created_at?: string
          e_mail?: string | null
          id?: string
          nome: string
          status: string
          user_id?: string
        }
        Update: {
          cargo?: string | null
          created_at?: string
          e_mail?: string | null
          id?: string
          nome?: string
          status?: string
          user_id?: string
        }
        Relationships: []
      }
      sx_v205d1536eef_prontuarios: {
        Row: {
          anotacao: string
          created_at: string
          data: string
          id: string
          paciente: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          anotacao: string
          created_at?: string
          data: string
          id?: string
          paciente: string
          user_id?: string
        }
        Update: {
          anotacao?: string
          created_at?: string
          data?: string
          id?: string
          paciente?: string
          user_id?: string
        }
        Relationships: []
      }
      sx_v205d1536eef_status: {
        Row: {
          agendado: string
          concluido: string | null
          created_at: string
          em_atendimento: string | null
          id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          agendado: string
          concluido?: string | null
          created_at?: string
          em_atendimento?: string | null
          id?: string
          user_id?: string
        }
        Update: {
          agendado?: string
          concluido?: string | null
          created_at?: string
          em_atendimento?: string | null
          id?: string
          user_id?: string
        }
        Relationships: []
      }
      sx_v205d1536eef_tarefas: {
        Row: {
          created_at: string
          descricao: string | null
          id: string
          prazo: string | null
          status: string
          titulo: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          descricao?: string | null
          id?: string
          prazo?: string | null
          status: string
          titulo: string
          user_id?: string
        }
        Update: {
          created_at?: string
          descricao?: string | null
          id?: string
          prazo?: string | null
          status?: string
          titulo?: string
          user_id?: string
        }
        Relationships: []
      }
      sx_v20d737523df_atividades: {
        Row: {
          assunto: string
          created_at: string
          data_e_hora: string
          id: string
          notas: string | null
          tipo: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          assunto: string
          created_at?: string
          data_e_hora: string
          id?: string
          notas?: string | null
          tipo: string
          user_id?: string
        }
        Update: {
          assunto?: string
          created_at?: string
          data_e_hora?: string
          id?: string
          notas?: string | null
          tipo?: string
          user_id?: string
        }
        Relationships: []
      }
      sx_v20d737523df_clientes: {
        Row: {
          cargo: string | null
          created_at: string
          e_mail: string
          id: string
          nome: string
          status: string
          telefone: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          cargo?: string | null
          created_at?: string
          e_mail: string
          id?: string
          nome: string
          status: string
          telefone?: string | null
          user_id?: string
        }
        Update: {
          cargo?: string | null
          created_at?: string
          e_mail?: string
          id?: string
          nome?: string
          status?: string
          telefone?: string | null
          user_id?: string
        }
        Relationships: []
      }
      sx_v20d737523df_empresas: {
        Row: {
          cidade_uf: string | null
          cnpj: string
          created_at: string
          id: string
          porte: string
          razao_social: string
          responsavel: string
          segmento: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          cidade_uf?: string | null
          cnpj: string
          created_at?: string
          id?: string
          porte: string
          razao_social: string
          responsavel: string
          segmento?: string | null
          user_id?: string
        }
        Update: {
          cidade_uf?: string | null
          cnpj?: string
          created_at?: string
          id?: string
          porte?: string
          razao_social?: string
          responsavel?: string
          segmento?: string | null
          user_id?: string
        }
        Relationships: []
      }
      sx_v20d737523df_faturas_assinaturas: {
        Row: {
          created_at: string
          data_de_vencimento: string
          id: string
          metodo: string
          plano: string
          status: string
          user_id: string
          valor_mensal: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          data_de_vencimento: string
          id?: string
          metodo: string
          plano: string
          status: string
          user_id?: string
          valor_mensal: number
        }
        Update: {
          created_at?: string
          data_de_vencimento?: string
          id?: string
          metodo?: string
          plano?: string
          status?: string
          user_id?: string
          valor_mensal?: number
        }
        Relationships: []
      }
      sx_v20d737523df_oportunidades: {
        Row: {
          created_at: string
          estagio: string
          id: string
          previsao_de_fechamento: string | null
          probabilidade: number | null
          titulo: string
          user_id: string
          valor_em_r: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          estagio: string
          id?: string
          previsao_de_fechamento?: string | null
          probabilidade?: number | null
          titulo: string
          user_id?: string
          valor_em_r: number
        }
        Update: {
          created_at?: string
          estagio?: string
          id?: string
          previsao_de_fechamento?: string | null
          probabilidade?: number | null
          titulo?: string
          user_id?: string
          valor_em_r?: number
        }
        Relationships: []
      }
      sx_v229a19a3c79_assinantes: {
        Row: {
          cpf: string
          created_at: string
          id: string
          nome: string
          plano: string
          status: string
          telefone: string | null
          user_id: string
          valor_mensal: number
        }
        ComputedFields: never
        Insert: {
          cpf: string
          created_at?: string
          id?: string
          nome: string
          plano: string
          status: string
          telefone?: string | null
          user_id?: string
          valor_mensal: number
        }
        Update: {
          cpf?: string
          created_at?: string
          id?: string
          nome?: string
          plano?: string
          status?: string
          telefone?: string | null
          user_id?: string
          valor_mensal?: number
        }
        Relationships: []
      }
      sx_v229a19a3c79_atracoes: {
        Row: {
          capacidade_por_hora: number
          created_at: string
          id: string
          nome: string
          status: string
          tipo: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          capacidade_por_hora: number
          created_at?: string
          id?: string
          nome: string
          status: string
          tipo: string
          user_id?: string
        }
        Update: {
          capacidade_por_hora?: number
          created_at?: string
          id?: string
          nome?: string
          status?: string
          tipo?: string
          user_id?: string
        }
        Relationships: []
      }
      sx_v229a19a3c79_ingressos: {
        Row: {
          created_at: string
          data_da_visita: string
          id: string
          status: string
          tipo: string
          user_id: string
          valor: number
          visitante: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          data_da_visita: string
          id?: string
          status: string
          tipo: string
          user_id?: string
          valor: number
          visitante: string
        }
        Update: {
          created_at?: string
          data_da_visita?: string
          id?: string
          status?: string
          tipo?: string
          user_id?: string
          valor?: number
          visitante?: string
        }
        Relationships: []
      }
      sx_v229a19a3c79_itens_de_inspecao: {
        Row: {
          conferido: string
          created_at: string
          id: string
          item: string
          manutencao: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          conferido: string
          created_at?: string
          id?: string
          item: string
          manutencao: string
          user_id?: string
        }
        Update: {
          conferido?: string
          created_at?: string
          id?: string
          item?: string
          manutencao?: string
          user_id?: string
        }
        Relationships: []
      }
      sx_v229a19a3c79_manutencoes: {
        Row: {
          atracao: string
          created_at: string
          custo: number
          data: string
          id: string
          responsavel: string
          status: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          atracao: string
          created_at?: string
          custo: number
          data: string
          id?: string
          responsavel: string
          status: string
          user_id?: string
        }
        Update: {
          atracao?: string
          created_at?: string
          custo?: number
          data?: string
          id?: string
          responsavel?: string
          status?: string
          user_id?: string
        }
        Relationships: []
      }
      sx_v22b95a8167d_clientes: {
        Row: {
          classificacao: string | null
          created_at: string
          e_mail: string | null
          empresa: string | null
          id: string
          nome: string
          observacoes: string | null
          status: string | null
          telefone: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          classificacao?: string | null
          created_at?: string
          e_mail?: string | null
          empresa?: string | null
          id?: string
          nome: string
          observacoes?: string | null
          status?: string | null
          telefone?: string | null
          user_id?: string
        }
        Update: {
          classificacao?: string | null
          created_at?: string
          e_mail?: string | null
          empresa?: string | null
          id?: string
          nome?: string
          observacoes?: string | null
          status?: string | null
          telefone?: string | null
          user_id?: string
        }
        Relationships: []
      }
      sx_v22b95a8167d_colaboradores: {
        Row: {
          cargo: string | null
          created_at: string
          departamento: string | null
          email: string | null
          id: string
          nome: string
          status: string | null
          telefone: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          cargo?: string | null
          created_at?: string
          departamento?: string | null
          email?: string | null
          id?: string
          nome: string
          status?: string | null
          telefone?: string | null
          user_id?: string
        }
        Update: {
          cargo?: string | null
          created_at?: string
          departamento?: string | null
          email?: string | null
          id?: string
          nome?: string
          status?: string | null
          telefone?: string | null
          user_id?: string
        }
        Relationships: []
      }
      sx_v22b95a8167d_lancamentos: {
        Row: {
          categoria: string | null
          created_at: string
          descricao: string
          forma_pagamento: string | null
          id: string
          status: string | null
          tipo: string | null
          user_id: string
          valor: number | null
          vencimento: string | null
        }
        ComputedFields: never
        Insert: {
          categoria?: string | null
          created_at?: string
          descricao: string
          forma_pagamento?: string | null
          id?: string
          status?: string | null
          tipo?: string | null
          user_id?: string
          valor?: number | null
          vencimento?: string | null
        }
        Update: {
          categoria?: string | null
          created_at?: string
          descricao?: string
          forma_pagamento?: string | null
          id?: string
          status?: string | null
          tipo?: string | null
          user_id?: string
          valor?: number | null
          vencimento?: string | null
        }
        Relationships: []
      }
      sx_v22b95a8167d_produtos: {
        Row: {
          categoria: string | null
          codigo: string | null
          created_at: string
          custo: number | null
          id: string
          nome: string
          preco_venda: number | null
          quantidade: number | null
          status: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          categoria?: string | null
          codigo?: string | null
          created_at?: string
          custo?: number | null
          id?: string
          nome: string
          preco_venda?: number | null
          quantidade?: number | null
          status?: string | null
          user_id?: string
        }
        Update: {
          categoria?: string | null
          codigo?: string | null
          created_at?: string
          custo?: number | null
          id?: string
          nome?: string
          preco_venda?: number | null
          quantidade?: number | null
          status?: string | null
          user_id?: string
        }
        Relationships: []
      }
      sx_v22b95a8167d_projetos: {
        Row: {
          created_at: string
          id: string
          nome: string
          objetivo: string | null
          prazo: string | null
          prioridade: string | null
          responsavel: string | null
          status: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          nome: string
          objetivo?: string | null
          prazo?: string | null
          prioridade?: string | null
          responsavel?: string | null
          status?: string | null
          user_id?: string
        }
        Update: {
          created_at?: string
          id?: string
          nome?: string
          objetivo?: string | null
          prazo?: string | null
          prioridade?: string | null
          responsavel?: string | null
          status?: string | null
          user_id?: string
        }
        Relationships: []
      }
      sx_v22b95a8167d_tarefas: {
        Row: {
          created_at: string
          id: string
          prazo: string | null
          prioridade: string | null
          projeto: string | null
          responsavel: string | null
          status: string | null
          titulo: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          prazo?: string | null
          prioridade?: string | null
          projeto?: string | null
          responsavel?: string | null
          status?: string | null
          titulo: string
          user_id?: string
        }
        Update: {
          created_at?: string
          id?: string
          prazo?: string | null
          prioridade?: string | null
          projeto?: string | null
          responsavel?: string | null
          status?: string | null
          titulo?: string
          user_id?: string
        }
        Relationships: []
      }
      sx_v22b95a8167d_vendas: {
        Row: {
          cliente: string
          created_at: string
          data: string | null
          desconto: string | null
          forma_pagamento: string | null
          id: string
          status: string | null
          user_id: string
          valor: number | null
        }
        ComputedFields: never
        Insert: {
          cliente: string
          created_at?: string
          data?: string | null
          desconto?: string | null
          forma_pagamento?: string | null
          id?: string
          status?: string | null
          user_id?: string
          valor?: number | null
        }
        Update: {
          cliente?: string
          created_at?: string
          data?: string | null
          desconto?: string | null
          forma_pagamento?: string | null
          id?: string
          status?: string | null
          user_id?: string
          valor?: number | null
        }
        Relationships: []
      }
      sx_v22cd353f7dd_consultas: {
        Row: {
          created_at: string
          data_e_horario: string
          especialidade: string
          id: string
          medico_responsavel: string
          paciente_vinculado: string
          status: string
          user_id: string
          valor_em_r: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          data_e_horario: string
          especialidade: string
          id?: string
          medico_responsavel: string
          paciente_vinculado: string
          status: string
          user_id?: string
          valor_em_r: number
        }
        Update: {
          created_at?: string
          data_e_horario?: string
          especialidade?: string
          id?: string
          medico_responsavel?: string
          paciente_vinculado?: string
          status?: string
          user_id?: string
          valor_em_r?: number
        }
        Relationships: []
      }
      sx_v22cd353f7dd_faturamento_clinico: {
        Row: {
          created_at: string
          descricao: string
          id: string
          origem: string
          situacao: string
          user_id: string
          valor: number
          vencimento: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          descricao: string
          id?: string
          origem: string
          situacao: string
          user_id?: string
          valor: number
          vencimento: string
        }
        Update: {
          created_at?: string
          descricao?: string
          id?: string
          origem?: string
          situacao?: string
          user_id?: string
          valor?: number
          vencimento?: string
        }
        Relationships: []
      }
      sx_v22cd353f7dd_pacientes: {
        Row: {
          convenio: string
          cpf: string
          created_at: string
          data_de_nascimento: string
          historico_alergico: string | null
          id: string
          nome_completo: string
          telefone: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          convenio: string
          cpf: string
          created_at?: string
          data_de_nascimento: string
          historico_alergico?: string | null
          id?: string
          nome_completo: string
          telefone: string
          user_id?: string
        }
        Update: {
          convenio?: string
          cpf?: string
          created_at?: string
          data_de_nascimento?: string
          historico_alergico?: string | null
          id?: string
          nome_completo?: string
          telefone?: string
          user_id?: string
        }
        Relationships: []
      }
      sx_v22cd353f7dd_planos_plataforma: {
        Row: {
          created_at: string
          id: string
          mensalidade: number
          nome_do_plano: string
          porte: string
          recursos: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          mensalidade: number
          nome_do_plano: string
          porte: string
          recursos: string
          user_id?: string
        }
        Update: {
          created_at?: string
          id?: string
          mensalidade?: number
          nome_do_plano?: string
          porte?: string
          recursos?: string
          user_id?: string
        }
        Relationships: []
      }
      sx_v22cd353f7dd_procedimentos: {
        Row: {
          categoria: string
          created_at: string
          custo_em_r: number
          duracao_em_minutos: number
          id: string
          nome_do_procedimento: string
          status: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          categoria: string
          created_at?: string
          custo_em_r: number
          duracao_em_minutos: number
          id?: string
          nome_do_procedimento: string
          status: string
          user_id?: string
        }
        Update: {
          categoria?: string
          created_at?: string
          custo_em_r?: number
          duracao_em_minutos?: number
          id?: string
          nome_do_procedimento?: string
          status?: string
          user_id?: string
        }
        Relationships: []
      }
      sx_v22cd353f7dd_prontuarios: {
        Row: {
          created_at: string
          data_de_registro: string
          diagnostico_cid_10: string
          id: string
          paciente: string
          prescricao_medica: string
          queixa_principal: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          data_de_registro: string
          diagnostico_cid_10: string
          id?: string
          paciente: string
          prescricao_medica: string
          queixa_principal: string
          user_id?: string
        }
        Update: {
          created_at?: string
          data_de_registro?: string
          diagnostico_cid_10?: string
          id?: string
          paciente?: string
          prescricao_medica?: string
          queixa_principal?: string
          user_id?: string
        }
        Relationships: []
      }
      sx_v22d464204b6_atendimentos: {
        Row: {
          created_at: string
          data: string | null
          id: string
          paciente: string
          profissional: string | null
          status: string | null
          user_id: string
          valor: number | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          data?: string | null
          id?: string
          paciente: string
          profissional?: string | null
          status?: string | null
          user_id?: string
          valor?: number | null
        }
        Update: {
          created_at?: string
          data?: string | null
          id?: string
          paciente?: string
          profissional?: string | null
          status?: string | null
          user_id?: string
          valor?: number | null
        }
        Relationships: []
      }
      sx_v22d464204b6_pacientes: {
        Row: {
          convenio: string | null
          cpf: string | null
          created_at: string
          diagnostico: string | null
          id: string
          nascimento: string | null
          nome: string
          telefone: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          convenio?: string | null
          cpf?: string | null
          created_at?: string
          diagnostico?: string | null
          id?: string
          nascimento?: string | null
          nome: string
          telefone?: string | null
          user_id?: string
        }
        Update: {
          convenio?: string | null
          cpf?: string | null
          created_at?: string
          diagnostico?: string | null
          id?: string
          nascimento?: string | null
          nome?: string
          telefone?: string | null
          user_id?: string
        }
        Relationships: []
      }
      sx_v22d464204b6_prontuarios: {
        Row: {
          conduta: string | null
          created_at: string
          data: string | null
          evolucao: string | null
          id: string
          paciente: string
          queixa: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          conduta?: string | null
          created_at?: string
          data?: string | null
          evolucao?: string | null
          id?: string
          paciente: string
          queixa?: string | null
          user_id?: string
        }
        Update: {
          conduta?: string | null
          created_at?: string
          data?: string | null
          evolucao?: string | null
          id?: string
          paciente?: string
          queixa?: string | null
          user_id?: string
        }
        Relationships: []
      }
      sx_v23228530efe_agendamentos: {
        Row: {
          created_at: string
          data_e_hora: string
          id: string
          responsavel: string | null
          status: string
          titulo: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          data_e_hora: string
          id?: string
          responsavel?: string | null
          status: string
          titulo: string
          user_id?: string
        }
        Update: {
          created_at?: string
          data_e_hora?: string
          id?: string
          responsavel?: string | null
          status?: string
          titulo?: string
          user_id?: string
        }
        Relationships: []
      }
      sx_v23228530efe_pacientes: {
        Row: {
          created_at: string
          e_mail: string | null
          id: string
          nascimento: string | null
          nome: string
          status: string
          telefone: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          e_mail?: string | null
          id?: string
          nascimento?: string | null
          nome: string
          status: string
          telefone?: string | null
          user_id?: string
        }
        Update: {
          created_at?: string
          e_mail?: string | null
          id?: string
          nascimento?: string | null
          nome?: string
          status?: string
          telefone?: string | null
          user_id?: string
        }
        Relationships: []
      }
      sx_v23228530efe_prontuarios: {
        Row: {
          anotacao: string
          created_at: string
          data: string
          id: string
          paciente: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          anotacao: string
          created_at?: string
          data: string
          id?: string
          paciente: string
          user_id?: string
        }
        Update: {
          anotacao?: string
          created_at?: string
          data?: string
          id?: string
          paciente?: string
          user_id?: string
        }
        Relationships: []
      }
      sx_v23228530efe_tarefas: {
        Row: {
          created_at: string
          descricao: string | null
          id: string
          prazo: string | null
          status: string
          titulo: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          descricao?: string | null
          id?: string
          prazo?: string | null
          status: string
          titulo: string
          user_id?: string
        }
        Update: {
          created_at?: string
          descricao?: string | null
          id?: string
          prazo?: string | null
          status?: string
          titulo?: string
          user_id?: string
        }
        Relationships: []
      }
      sx_v2347e8f191e_agenda: {
        Row: {
          created_at: string
          data_e_hora: string
          dentista: string
          id: string
          paciente: string
          procedimento: string
          status: string
          user_id: string
          valor_estimado: number | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          data_e_hora: string
          dentista: string
          id?: string
          paciente: string
          procedimento: string
          status: string
          user_id?: string
          valor_estimado?: number | null
        }
        Update: {
          created_at?: string
          data_e_hora?: string
          dentista?: string
          id?: string
          paciente?: string
          procedimento?: string
          status?: string
          user_id?: string
          valor_estimado?: number | null
        }
        Relationships: []
      }
      sx_v2347e8f191e_dentistas: {
        Row: {
          comissao: number | null
          created_at: string
          cro: string
          especialidade: string
          id: string
          nome_profissional: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          comissao?: number | null
          created_at?: string
          cro: string
          especialidade: string
          id?: string
          nome_profissional: string
          user_id?: string
        }
        Update: {
          comissao?: number | null
          created_at?: string
          cro?: string
          especialidade?: string
          id?: string
          nome_profissional?: string
          user_id?: string
        }
        Relationships: []
      }
      sx_v2347e8f191e_estoque: {
        Row: {
          created_at: string
          fornecedor: string | null
          id: string
          nome_do_produto: string
          quantidade_atual: number
          quantidade_minima: number
          ultima_compra: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          fornecedor?: string | null
          id?: string
          nome_do_produto: string
          quantidade_atual: number
          quantidade_minima: number
          ultima_compra?: string | null
          user_id?: string
        }
        Update: {
          created_at?: string
          fornecedor?: string | null
          id?: string
          nome_do_produto?: string
          quantidade_atual?: number
          quantidade_minima?: number
          ultima_compra?: string | null
          user_id?: string
        }
        Relationships: []
      }
      sx_v2347e8f191e_fluxo_de_caixa: {
        Row: {
          categoria: string
          created_at: string
          data_de_pagamento: string
          descricao: string
          id: string
          status: string
          tipo: string
          user_id: string
          valor: number
        }
        ComputedFields: never
        Insert: {
          categoria: string
          created_at?: string
          data_de_pagamento: string
          descricao: string
          id?: string
          status: string
          tipo: string
          user_id?: string
          valor: number
        }
        Update: {
          categoria?: string
          created_at?: string
          data_de_pagamento?: string
          descricao?: string
          id?: string
          status?: string
          tipo?: string
          user_id?: string
          valor?: number
        }
        Relationships: []
      }
      sx_v2347e8f191e_orcamentos: {
        Row: {
          condicao_de_pagamento: string | null
          created_at: string
          data_de_validade: string | null
          etapa: string
          id: string
          paciente: string
          titulo_do_plano: string
          user_id: string
          valor_total: number
        }
        ComputedFields: never
        Insert: {
          condicao_de_pagamento?: string | null
          created_at?: string
          data_de_validade?: string | null
          etapa: string
          id?: string
          paciente: string
          titulo_do_plano: string
          user_id?: string
          valor_total: number
        }
        Update: {
          condicao_de_pagamento?: string | null
          created_at?: string
          data_de_validade?: string | null
          etapa?: string
          id?: string
          paciente?: string
          titulo_do_plano?: string
          user_id?: string
          valor_total?: number
        }
        Relationships: []
      }
      sx_v2347e8f191e_pacientes: {
        Row: {
          cpf: string
          created_at: string
          data_de_nascimento: string
          e_mail: string | null
          historico_medico: string | null
          id: string
          nome_completo: string
          telefone: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          cpf: string
          created_at?: string
          data_de_nascimento: string
          e_mail?: string | null
          historico_medico?: string | null
          id?: string
          nome_completo: string
          telefone: string
          user_id?: string
        }
        Update: {
          cpf?: string
          created_at?: string
          data_de_nascimento?: string
          e_mail?: string | null
          historico_medico?: string | null
          id?: string
          nome_completo?: string
          telefone?: string
          user_id?: string
        }
        Relationships: []
      }
      sx_v2347e8f191e_prontuarios: {
        Row: {
          anamnese: string
          created_at: string
          data_da_evolucao: string
          id: string
          paciente: string
          prescricoes: string | null
          tratamento_realizado: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          anamnese: string
          created_at?: string
          data_da_evolucao: string
          id?: string
          paciente: string
          prescricoes?: string | null
          tratamento_realizado: string
          user_id?: string
        }
        Update: {
          anamnese?: string
          created_at?: string
          data_da_evolucao?: string
          id?: string
          paciente?: string
          prescricoes?: string | null
          tratamento_realizado?: string
          user_id?: string
        }
        Relationships: []
      }
      sx_v2347e8f191e_unidades: {
        Row: {
          created_at: string
          endereco: string
          id: string
          nome_da_unidade: string
          status: string
          telefone_comercial: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          endereco: string
          id?: string
          nome_da_unidade: string
          status: string
          telefone_comercial: string
          user_id?: string
        }
        Update: {
          created_at?: string
          endereco?: string
          id?: string
          nome_da_unidade?: string
          status?: string
          telefone_comercial?: string
          user_id?: string
        }
        Relationships: []
      }
      sx_v239d03bdec7_assinatura: {
        Row: {
          cliente: string
          created_at: string
          data_inicio: string | null
          id: string
          plano: string | null
          status: string | null
          user_id: string
          valor_mensal: number | null
        }
        ComputedFields: never
        Insert: {
          cliente: string
          created_at?: string
          data_inicio?: string | null
          id?: string
          plano?: string | null
          status?: string | null
          user_id?: string
          valor_mensal?: number | null
        }
        Update: {
          cliente?: string
          created_at?: string
          data_inicio?: string | null
          id?: string
          plano?: string | null
          status?: string | null
          user_id?: string
          valor_mensal?: number | null
        }
        Relationships: []
      }
      sx_v239d03bdec7_cliente: {
        Row: {
          contato_responsavel: string | null
          created_at: string
          email: string | null
          id: string
          nome_empresa: string
          segmento: string | null
          status: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          contato_responsavel?: string | null
          created_at?: string
          email?: string | null
          id?: string
          nome_empresa: string
          segmento?: string | null
          status?: string | null
          user_id?: string
        }
        Update: {
          contato_responsavel?: string | null
          created_at?: string
          email?: string | null
          id?: string
          nome_empresa?: string
          segmento?: string | null
          status?: string | null
          user_id?: string
        }
        Relationships: []
      }
      sx_v239d03bdec7_fatura: {
        Row: {
          cliente: string
          created_at: string
          data_pagamento: string | null
          data_vencimento: string | null
          id: string
          status: string | null
          user_id: string
          valor: number | null
        }
        ComputedFields: never
        Insert: {
          cliente: string
          created_at?: string
          data_pagamento?: string | null
          data_vencimento?: string | null
          id?: string
          status?: string | null
          user_id?: string
          valor?: number | null
        }
        Update: {
          cliente?: string
          created_at?: string
          data_pagamento?: string | null
          data_vencimento?: string | null
          id?: string
          status?: string | null
          user_id?: string
          valor?: number | null
        }
        Relationships: []
      }
      sx_v239d03bdec7_oportunidade: {
        Row: {
          created_at: string
          data_previsao: string | null
          empresa: string
          id: string
          probabilidade: string | null
          status: string | null
          user_id: string
          valor_estimado: number | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          data_previsao?: string | null
          empresa: string
          id?: string
          probabilidade?: string | null
          status?: string | null
          user_id?: string
          valor_estimado?: number | null
        }
        Update: {
          created_at?: string
          data_previsao?: string | null
          empresa?: string
          id?: string
          probabilidade?: string | null
          status?: string | null
          user_id?: string
          valor_estimado?: number | null
        }
        Relationships: []
      }
      sx_v23d2350aeea_agenda_de_consultas: {
        Row: {
          created_at: string
          data_e_hora: string
          id: string
          medico_responsavel: string
          paciente: string
          status_da_consulta: string
          tipo: string
          unidade_de_atendimento: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          data_e_hora: string
          id?: string
          medico_responsavel: string
          paciente: string
          status_da_consulta: string
          tipo: string
          unidade_de_atendimento: string
          user_id?: string
        }
        Update: {
          created_at?: string
          data_e_hora?: string
          id?: string
          medico_responsavel?: string
          paciente?: string
          status_da_consulta?: string
          tipo?: string
          unidade_de_atendimento?: string
          user_id?: string
        }
        Relationships: []
      }
      sx_v23d2350aeea_corpo_clinico: {
        Row: {
          created_at: string
          crm: string
          especialidade: string
          id: string
          nome_do_medico: string
          status_de_disponibilidade: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          crm: string
          especialidade: string
          id?: string
          nome_do_medico: string
          status_de_disponibilidade: string
          user_id?: string
        }
        Update: {
          created_at?: string
          crm?: string
          especialidade?: string
          id?: string
          nome_do_medico?: string
          status_de_disponibilidade?: string
          user_id?: string
        }
        Relationships: []
      }
      sx_v23d2350aeea_financeiro: {
        Row: {
          categoria: string
          created_at: string
          descricao: string
          id: string
          status_de_pagamento: string
          tipo_de_lancamento: string
          user_id: string
          valor: number
          vencimento: string
        }
        ComputedFields: never
        Insert: {
          categoria: string
          created_at?: string
          descricao: string
          id?: string
          status_de_pagamento: string
          tipo_de_lancamento: string
          user_id?: string
          valor: number
          vencimento: string
        }
        Update: {
          categoria?: string
          created_at?: string
          descricao?: string
          id?: string
          status_de_pagamento?: string
          tipo_de_lancamento?: string
          user_id?: string
          valor?: number
          vencimento?: string
        }
        Relationships: []
      }
      sx_v23d2350aeea_pacientes: {
        Row: {
          cpf: string
          created_at: string
          data_de_nascimento: string
          e_mail: string | null
          id: string
          nome_completo: string
          plano_de_saude: string | null
          telefone: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          cpf: string
          created_at?: string
          data_de_nascimento: string
          e_mail?: string | null
          id?: string
          nome_completo: string
          plano_de_saude?: string | null
          telefone: string
          user_id?: string
        }
        Update: {
          cpf?: string
          created_at?: string
          data_de_nascimento?: string
          e_mail?: string | null
          id?: string
          nome_completo?: string
          plano_de_saude?: string | null
          telefone?: string
          user_id?: string
        }
        Relationships: []
      }
      sx_v23d2350aeea_prontuarios_eletronicos: {
        Row: {
          anamnese: string
          created_at: string
          data_do_registro: string
          evolucao_clinica: string
          id: string
          prescricao_medica: string | null
          titulo_do_atendimento: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          anamnese: string
          created_at?: string
          data_do_registro: string
          evolucao_clinica: string
          id?: string
          prescricao_medica?: string | null
          titulo_do_atendimento: string
          user_id?: string
        }
        Update: {
          anamnese?: string
          created_at?: string
          data_do_registro?: string
          evolucao_clinica?: string
          id?: string
          prescricao_medica?: string | null
          titulo_do_atendimento?: string
          user_id?: string
        }
        Relationships: []
      }
      sx_v23d2350aeea_unidades: {
        Row: {
          cnpj: string
          created_at: string
          endereco: string
          id: string
          nome_da_unidade: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          cnpj: string
          created_at?: string
          endereco: string
          id?: string
          nome_da_unidade: string
          user_id?: string
        }
        Update: {
          cnpj?: string
          created_at?: string
          endereco?: string
          id?: string
          nome_da_unidade?: string
          user_id?: string
        }
        Relationships: []
      }
      sx_v23f2d44a0f8_animais: {
        Row: {
          cliente: string | null
          created_at: string
          especie: string | null
          id: string
          idade: number | null
          nome_do_pet: string
          raca: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          cliente?: string | null
          created_at?: string
          especie?: string | null
          id?: string
          idade?: number | null
          nome_do_pet: string
          raca?: string | null
          user_id?: string
        }
        Update: {
          cliente?: string | null
          created_at?: string
          especie?: string | null
          id?: string
          idade?: number | null
          nome_do_pet?: string
          raca?: string | null
          user_id?: string
        }
        Relationships: []
      }
      sx_v23f2d44a0f8_clientes: {
        Row: {
          cidade: string | null
          cpf: string | null
          created_at: string
          e_mail: string | null
          id: string
          nome_completo: string
          telefone: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          cidade?: string | null
          cpf?: string | null
          created_at?: string
          e_mail?: string | null
          id?: string
          nome_completo: string
          telefone?: string | null
          user_id?: string
        }
        Update: {
          cidade?: string | null
          cpf?: string | null
          created_at?: string
          e_mail?: string | null
          id?: string
          nome_completo?: string
          telefone?: string | null
          user_id?: string
        }
        Relationships: []
      }
      sx_v23f2d44a0f8_consultas: {
        Row: {
          animal: string | null
          created_at: string
          data_e_hora: string
          diagnostico: string | null
          id: string
          status: string | null
          user_id: string
          valor_r: number | null
          veterinario: string | null
        }
        ComputedFields: never
        Insert: {
          animal?: string | null
          created_at?: string
          data_e_hora: string
          diagnostico?: string | null
          id?: string
          status?: string | null
          user_id?: string
          valor_r?: number | null
          veterinario?: string | null
        }
        Update: {
          animal?: string | null
          created_at?: string
          data_e_hora?: string
          diagnostico?: string | null
          id?: string
          status?: string | null
          user_id?: string
          valor_r?: number | null
          veterinario?: string | null
        }
        Relationships: []
      }
      sx_v23f2d44a0f8_fornecedores: {
        Row: {
          cnpj: string | null
          created_at: string
          id: string
          razao_social: string
          telefone: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          cnpj?: string | null
          created_at?: string
          id?: string
          razao_social: string
          telefone?: string | null
          user_id?: string
        }
        Update: {
          cnpj?: string | null
          created_at?: string
          id?: string
          razao_social?: string
          telefone?: string | null
          user_id?: string
        }
        Relationships: []
      }
      sx_v23f2d44a0f8_produtos: {
        Row: {
          categoria: string | null
          codigo: string | null
          created_at: string
          estoque: number | null
          id: string
          nome_do_produto: string
          preco_de_venda_r: number | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          categoria?: string | null
          codigo?: string | null
          created_at?: string
          estoque?: number | null
          id?: string
          nome_do_produto: string
          preco_de_venda_r?: number | null
          user_id?: string
        }
        Update: {
          categoria?: string | null
          codigo?: string | null
          created_at?: string
          estoque?: number | null
          id?: string
          nome_do_produto?: string
          preco_de_venda_r?: number | null
          user_id?: string
        }
        Relationships: []
      }
      sx_v23f2d44a0f8_vendas: {
        Row: {
          cliente: string | null
          created_at: string
          data: string
          forma_de_pagamento: string | null
          id: string
          total_r: number | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          cliente?: string | null
          created_at?: string
          data: string
          forma_de_pagamento?: string | null
          id?: string
          total_r?: number | null
          user_id?: string
        }
        Update: {
          cliente?: string | null
          created_at?: string
          data?: string
          forma_de_pagamento?: string | null
          id?: string
          total_r?: number | null
          user_id?: string
        }
        Relationships: []
      }
      sx_v23f2d44a0f8_veterinarios: {
        Row: {
          created_at: string
          crmv: string | null
          especialidade: string | null
          id: string
          nome: string
          telefone: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          crmv?: string | null
          especialidade?: string | null
          id?: string
          nome: string
          telefone?: string | null
          user_id?: string
        }
        Update: {
          created_at?: string
          crmv?: string | null
          especialidade?: string | null
          id?: string
          nome?: string
          telefone?: string | null
          user_id?: string
        }
        Relationships: []
      }
      sx_v24b5650b4fc_arquivos: {
        Row: {
          autor: string | null
          created_at: string
          id: string
          nome: string
          origem: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          autor?: string | null
          created_at?: string
          id?: string
          nome: string
          origem?: string | null
          user_id?: string
        }
        Update: {
          autor?: string | null
          created_at?: string
          id?: string
          nome?: string
          origem?: string | null
          user_id?: string
        }
        Relationships: []
      }
      sx_v24b5650b4fc_pets: {
        Row: {
          created_at: string
          especie: string | null
          id: string
          nome: string
          tutor: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          especie?: string | null
          id?: string
          nome: string
          tutor: string
          user_id?: string
        }
        Update: {
          created_at?: string
          especie?: string | null
          id?: string
          nome?: string
          tutor?: string
          user_id?: string
        }
        Relationships: []
      }
      sx_v24b5650b4fc_tutores: {
        Row: {
          cpf: string | null
          created_at: string
          id: string
          nome: string
          telefone: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          cpf?: string | null
          created_at?: string
          id?: string
          nome: string
          telefone?: string | null
          user_id?: string
        }
        Update: {
          cpf?: string | null
          created_at?: string
          id?: string
          nome?: string
          telefone?: string | null
          user_id?: string
        }
        Relationships: []
      }
      sx_v25b48b6457b_manutencao: {
        Row: {
          created_at: string
          data_agendamento: string | null
          id: string
          status: string | null
          tipo: string | null
          user_id: string
          valor: number | null
          veiculo: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          data_agendamento?: string | null
          id?: string
          status?: string | null
          tipo?: string | null
          user_id?: string
          valor?: number | null
          veiculo: string
        }
        Update: {
          created_at?: string
          data_agendamento?: string | null
          id?: string
          status?: string | null
          tipo?: string | null
          user_id?: string
          valor?: number | null
          veiculo?: string
        }
        Relationships: []
      }
      sx_v25b48b6457b_motorista: {
        Row: {
          cnh: string | null
          created_at: string
          id: string
          nome_completo: string
          pontuacao: string | null
          status: string | null
          telefone: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          cnh?: string | null
          created_at?: string
          id?: string
          nome_completo: string
          pontuacao?: string | null
          status?: string | null
          telefone?: string | null
          user_id?: string
        }
        Update: {
          cnh?: string | null
          created_at?: string
          id?: string
          nome_completo?: string
          pontuacao?: string | null
          status?: string | null
          telefone?: string | null
          user_id?: string
        }
        Relationships: []
      }
      sx_v25b48b6457b_veiculo: {
        Row: {
          ano: number | null
          categoria: string | null
          created_at: string
          id: string
          modelo: string | null
          placa: string
          status: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          ano?: number | null
          categoria?: string | null
          created_at?: string
          id?: string
          modelo?: string | null
          placa: string
          status?: string | null
          user_id?: string
        }
        Update: {
          ano?: number | null
          categoria?: string | null
          created_at?: string
          id?: string
          modelo?: string | null
          placa?: string
          status?: string | null
          user_id?: string
        }
        Relationships: []
      }
      sx_v25b48b6457b_viagem: {
        Row: {
          created_at: string
          destino: string | null
          id: string
          km_rodado: string | null
          motorista: string | null
          origem: string | null
          status: string | null
          user_id: string
          veiculo: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          destino?: string | null
          id?: string
          km_rodado?: string | null
          motorista?: string | null
          origem?: string | null
          status?: string | null
          user_id?: string
          veiculo: string
        }
        Update: {
          created_at?: string
          destino?: string | null
          id?: string
          km_rodado?: string | null
          motorista?: string | null
          origem?: string | null
          status?: string | null
          user_id?: string
          veiculo?: string
        }
        Relationships: []
      }
      sx_v26808442f98_itens_inspecionados: {
        Row: {
          created_at: string
          id: string
          item: string
          manutencao: string
          resultado: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          item: string
          manutencao: string
          resultado: string
          user_id?: string
        }
        Update: {
          created_at?: string
          id?: string
          item?: string
          manutencao?: string
          resultado?: string
          user_id?: string
        }
        Relationships: []
      }
      sx_v26808442f98_manutencoes: {
        Row: {
          created_at: string
          custo: number | null
          data: string | null
          descricao: string
          id: string
          status: string | null
          user_id: string
          veiculo: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          custo?: number | null
          data?: string | null
          descricao: string
          id?: string
          status?: string | null
          user_id?: string
          veiculo: string
        }
        Update: {
          created_at?: string
          custo?: number | null
          data?: string | null
          descricao?: string
          id?: string
          status?: string | null
          user_id?: string
          veiculo?: string
        }
        Relationships: []
      }
      sx_v26808442f98_motoristas: {
        Row: {
          categoria: string | null
          cnh: string | null
          created_at: string
          id: string
          nome: string
          status: string | null
          telefone: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          categoria?: string | null
          cnh?: string | null
          created_at?: string
          id?: string
          nome: string
          status?: string | null
          telefone?: string | null
          user_id?: string
        }
        Update: {
          categoria?: string | null
          cnh?: string | null
          created_at?: string
          id?: string
          nome?: string
          status?: string | null
          telefone?: string | null
          user_id?: string
        }
        Relationships: []
      }
      sx_v26808442f98_veiculos: {
        Row: {
          ano: number | null
          capacidade_em_toneladas: number | null
          created_at: string
          id: string
          modelo: string | null
          placa: string
          status: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          ano?: number | null
          capacidade_em_toneladas?: number | null
          created_at?: string
          id?: string
          modelo?: string | null
          placa: string
          status?: string | null
          user_id?: string
        }
        Update: {
          ano?: number | null
          capacidade_em_toneladas?: number | null
          created_at?: string
          id?: string
          modelo?: string | null
          placa?: string
          status?: string | null
          user_id?: string
        }
        Relationships: []
      }
      sx_v26808442f98_viagens: {
        Row: {
          created_at: string
          data_de_saida: string | null
          destino: string
          id: string
          motorista: string
          status: string | null
          user_id: string
          valor_do_frete: number | null
          veiculo: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          data_de_saida?: string | null
          destino: string
          id?: string
          motorista: string
          status?: string | null
          user_id?: string
          valor_do_frete?: number | null
          veiculo: string
        }
        Update: {
          created_at?: string
          data_de_saida?: string | null
          destino?: string
          id?: string
          motorista?: string
          status?: string | null
          user_id?: string
          valor_do_frete?: number | null
          veiculo?: string
        }
        Relationships: []
      }
      sx_v26bb7e9962c_consultas: {
        Row: {
          created_at: string
          data: string | null
          horario: string | null
          id: string
          paciente: string
          status: string | null
          user_id: string
          valor: number | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          data?: string | null
          horario?: string | null
          id?: string
          paciente: string
          status?: string | null
          user_id?: string
          valor?: number | null
        }
        Update: {
          created_at?: string
          data?: string | null
          horario?: string | null
          id?: string
          paciente?: string
          status?: string | null
          user_id?: string
          valor?: number | null
        }
        Relationships: []
      }
      sx_v26bb7e9962c_faturamento: {
        Row: {
          created_at: string
          data_de_pagamento: string | null
          descricao: string
          id: string
          paciente: string | null
          situacao: string | null
          user_id: string
          valor: number | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          data_de_pagamento?: string | null
          descricao: string
          id?: string
          paciente?: string | null
          situacao?: string | null
          user_id?: string
          valor?: number | null
        }
        Update: {
          created_at?: string
          data_de_pagamento?: string | null
          descricao?: string
          id?: string
          paciente?: string | null
          situacao?: string | null
          user_id?: string
          valor?: number | null
        }
        Relationships: []
      }
      sx_v26bb7e9962c_pacientes: {
        Row: {
          convenio: string | null
          created_at: string
          data_de_nascimento: string | null
          e_mail: string | null
          id: string
          nome_completo: string
          telefone: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          convenio?: string | null
          created_at?: string
          data_de_nascimento?: string | null
          e_mail?: string | null
          id?: string
          nome_completo: string
          telefone?: string | null
          user_id?: string
        }
        Update: {
          convenio?: string | null
          created_at?: string
          data_de_nascimento?: string | null
          e_mail?: string | null
          id?: string
          nome_completo?: string
          telefone?: string | null
          user_id?: string
        }
        Relationships: []
      }
      sx_v26bb7e9962c_prontuarios: {
        Row: {
          anexos: string | null
          created_at: string
          diagnostico: string | null
          id: string
          paciente: string
          prescricao: string | null
          queixa_principal: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          anexos?: string | null
          created_at?: string
          diagnostico?: string | null
          id?: string
          paciente: string
          prescricao?: string | null
          queixa_principal?: string | null
          user_id?: string
        }
        Update: {
          anexos?: string | null
          created_at?: string
          diagnostico?: string | null
          id?: string
          paciente?: string
          prescricao?: string | null
          queixa_principal?: string | null
          user_id?: string
        }
        Relationships: []
      }
      sx_v26fefbf24b3_chamados: {
        Row: {
          assunto: string
          created_at: string
          descricao: string | null
          id: string
          prioridade: string
          status: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          assunto: string
          created_at?: string
          descricao?: string | null
          id?: string
          prioridade: string
          status: string
          user_id?: string
        }
        Update: {
          assunto?: string
          created_at?: string
          descricao?: string | null
          id?: string
          prioridade?: string
          status?: string
          user_id?: string
        }
        Relationships: []
      }
      sx_v26fefbf24b3_despesas: {
        Row: {
          created_at: string
          descricao: string | null
          id: string
          nome: string
          status: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          descricao?: string | null
          id?: string
          nome: string
          status: string
          user_id?: string
        }
        Update: {
          created_at?: string
          descricao?: string | null
          id?: string
          nome?: string
          status?: string
          user_id?: string
        }
        Relationships: []
      }
      sx_v26fefbf24b3_manutencoes: {
        Row: {
          created_at: string
          descricao: string | null
          id: string
          nome: string
          status: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          descricao?: string | null
          id?: string
          nome: string
          status: string
          user_id?: string
        }
        Update: {
          created_at?: string
          descricao?: string | null
          id?: string
          nome?: string
          status?: string
          user_id?: string
        }
        Relationships: []
      }
      sx_v26fefbf24b3_pedidos: {
        Row: {
          cliente: string
          created_at: string
          data: string | null
          id: string
          status: string
          user_id: string
          valor: number
        }
        ComputedFields: never
        Insert: {
          cliente: string
          created_at?: string
          data?: string | null
          id?: string
          status: string
          user_id?: string
          valor: number
        }
        Update: {
          cliente?: string
          created_at?: string
          data?: string | null
          id?: string
          status?: string
          user_id?: string
          valor?: number
        }
        Relationships: []
      }
      sx_v26fefbf24b3_status: {
        Row: {
          aberta: string
          concluida: string | null
          created_at: string
          em_oficina: string | null
          id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          aberta: string
          concluida?: string | null
          created_at?: string
          em_oficina?: string | null
          id?: string
          user_id?: string
        }
        Update: {
          aberta?: string
          concluida?: string | null
          created_at?: string
          em_oficina?: string | null
          id?: string
          user_id?: string
        }
        Relationships: []
      }
      sx_v26fefbf24b3_tarefas: {
        Row: {
          created_at: string
          descricao: string | null
          id: string
          prazo: string | null
          status: string
          titulo: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          descricao?: string | null
          id?: string
          prazo?: string | null
          status: string
          titulo: string
          user_id?: string
        }
        Update: {
          created_at?: string
          descricao?: string | null
          id?: string
          prazo?: string | null
          status?: string
          titulo?: string
          user_id?: string
        }
        Relationships: []
      }
      sx_v27e1a1d1023_fretes: {
        Row: {
          created_at: string
          destino: string
          id: string
          origem: string
          status: string
          user_id: string
          valor: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          destino: string
          id?: string
          origem: string
          status: string
          user_id?: string
          valor: number
        }
        Update: {
          created_at?: string
          destino?: string
          id?: string
          origem?: string
          status?: string
          user_id?: string
          valor?: number
        }
        Relationships: []
      }
      sx_v27e1a1d1023_motoristas: {
        Row: {
          created_at: string
          id: string
          nome: string
          telefone: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          nome: string
          telefone?: string | null
          user_id?: string
        }
        Update: {
          created_at?: string
          id?: string
          nome?: string
          telefone?: string | null
          user_id?: string
        }
        Relationships: []
      }
      sx_v27e1a1d1023_veiculos: {
        Row: {
          created_at: string
          id: string
          modelo: string | null
          placa: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          modelo?: string | null
          placa: string
          user_id?: string
        }
        Update: {
          created_at?: string
          id?: string
          modelo?: string | null
          placa?: string
          user_id?: string
        }
        Relationships: []
      }
      sx_v28ca7d08374_assinatura: {
        Row: {
          cliente: string
          created_at: string
          data_inicio: string | null
          id: string
          plano: string | null
          status: string | null
          user_id: string
          valor_mensal: number | null
        }
        ComputedFields: never
        Insert: {
          cliente: string
          created_at?: string
          data_inicio?: string | null
          id?: string
          plano?: string | null
          status?: string | null
          user_id?: string
          valor_mensal?: number | null
        }
        Update: {
          cliente?: string
          created_at?: string
          data_inicio?: string | null
          id?: string
          plano?: string | null
          status?: string | null
          user_id?: string
          valor_mensal?: number | null
        }
        Relationships: []
      }
      sx_v28ca7d08374_cliente: {
        Row: {
          created_at: string
          email: string | null
          id: string
          nome_empresa: string
          responsavel: string | null
          status: string | null
          user_id: string
          whatsapp: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email?: string | null
          id?: string
          nome_empresa: string
          responsavel?: string | null
          status?: string | null
          user_id?: string
          whatsapp?: string | null
        }
        Update: {
          created_at?: string
          email?: string | null
          id?: string
          nome_empresa?: string
          responsavel?: string | null
          status?: string | null
          user_id?: string
          whatsapp?: string | null
        }
        Relationships: []
      }
      sx_v28ca7d08374_fatura: {
        Row: {
          assinatura: string
          created_at: string
          id: string
          metodo: string | null
          status: string | null
          user_id: string
          valor: number | null
          vencimento: string | null
        }
        ComputedFields: never
        Insert: {
          assinatura: string
          created_at?: string
          id?: string
          metodo?: string | null
          status?: string | null
          user_id?: string
          valor?: number | null
          vencimento?: string | null
        }
        Update: {
          assinatura?: string
          created_at?: string
          id?: string
          metodo?: string | null
          status?: string | null
          user_id?: string
          valor?: number | null
          vencimento?: string | null
        }
        Relationships: []
      }
      sx_v28f45fa50cd_animais: {
        Row: {
          cliente: string | null
          created_at: string
          especie: string | null
          id: string
          idade: number | null
          nome_do_pet: string
          raca: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          cliente?: string | null
          created_at?: string
          especie?: string | null
          id?: string
          idade?: number | null
          nome_do_pet: string
          raca?: string | null
          user_id?: string
        }
        Update: {
          cliente?: string | null
          created_at?: string
          especie?: string | null
          id?: string
          idade?: number | null
          nome_do_pet?: string
          raca?: string | null
          user_id?: string
        }
        Relationships: []
      }
      sx_v28f45fa50cd_clientes: {
        Row: {
          cidade: string | null
          cpf: string | null
          created_at: string
          e_mail: string | null
          id: string
          nome_completo: string
          telefone: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          cidade?: string | null
          cpf?: string | null
          created_at?: string
          e_mail?: string | null
          id?: string
          nome_completo: string
          telefone?: string | null
          user_id?: string
        }
        Update: {
          cidade?: string | null
          cpf?: string | null
          created_at?: string
          e_mail?: string | null
          id?: string
          nome_completo?: string
          telefone?: string | null
          user_id?: string
        }
        Relationships: []
      }
      sx_v28f45fa50cd_comprimidos: {
        Row: {
          created_at: string
          f_3_campos_para_preencher_fornecedor_cnp: string
          id: string
          quantidade: number | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          f_3_campos_para_preencher_fornecedor_cnp: string
          id?: string
          quantidade?: number | null
          user_id?: string
        }
        Update: {
          created_at?: string
          f_3_campos_para_preencher_fornecedor_cnp?: string
          id?: string
          quantidade?: number | null
          user_id?: string
        }
        Relationships: []
      }
      sx_v28f45fa50cd_consultas: {
        Row: {
          animal: string | null
          created_at: string
          data_e_hora: string
          diagnostico: string | null
          id: string
          status: string | null
          user_id: string
          valor_r: number | null
          veterinario: string | null
        }
        ComputedFields: never
        Insert: {
          animal?: string | null
          created_at?: string
          data_e_hora: string
          diagnostico?: string | null
          id?: string
          status?: string | null
          user_id?: string
          valor_r?: number | null
          veterinario?: string | null
        }
        Update: {
          animal?: string | null
          created_at?: string
          data_e_hora?: string
          diagnostico?: string | null
          id?: string
          status?: string | null
          user_id?: string
          valor_r?: number | null
          veterinario?: string | null
        }
        Relationships: []
      }
      sx_v28f45fa50cd_fornecedores: {
        Row: {
          cnpj: string | null
          created_at: string
          id: string
          razao_social: string
          telefone: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          cnpj?: string | null
          created_at?: string
          id?: string
          razao_social: string
          telefone?: string | null
          user_id?: string
        }
        Update: {
          cnpj?: string | null
          created_at?: string
          id?: string
          razao_social?: string
          telefone?: string | null
          user_id?: string
        }
        Relationships: []
      }
      sx_v28f45fa50cd_produtos: {
        Row: {
          categoria: string | null
          codigo: string | null
          created_at: string
          estoque: number | null
          id: string
          nome_do_produto: string
          preco_de_venda_r: number | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          categoria?: string | null
          codigo?: string | null
          created_at?: string
          estoque?: number | null
          id?: string
          nome_do_produto: string
          preco_de_venda_r?: number | null
          user_id?: string
        }
        Update: {
          categoria?: string | null
          codigo?: string | null
          created_at?: string
          estoque?: number | null
          id?: string
          nome_do_produto?: string
          preco_de_venda_r?: number | null
          user_id?: string
        }
        Relationships: []
      }
      sx_v28f45fa50cd_remedio: {
        Row: {
          created_at: string
          f_3_campos_para_preencher_fornecedor_cnp: string
          id: string
          quantidade: number | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          f_3_campos_para_preencher_fornecedor_cnp: string
          id?: string
          quantidade?: number | null
          user_id?: string
        }
        Update: {
          created_at?: string
          f_3_campos_para_preencher_fornecedor_cnp?: string
          id?: string
          quantidade?: number | null
          user_id?: string
        }
        Relationships: []
      }
      sx_v28f45fa50cd_vendas: {
        Row: {
          cliente: string | null
          created_at: string
          data: string
          forma_de_pagamento: string | null
          id: string
          total_r: number | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          cliente?: string | null
          created_at?: string
          data: string
          forma_de_pagamento?: string | null
          id?: string
          total_r?: number | null
          user_id?: string
        }
        Update: {
          cliente?: string | null
          created_at?: string
          data?: string
          forma_de_pagamento?: string | null
          id?: string
          total_r?: number | null
          user_id?: string
        }
        Relationships: []
      }
      sx_v28f45fa50cd_veterinarios: {
        Row: {
          created_at: string
          crmv: string | null
          especialidade: string | null
          id: string
          nome: string
          telefone: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          crmv?: string | null
          especialidade?: string | null
          id?: string
          nome: string
          telefone?: string | null
          user_id?: string
        }
        Update: {
          created_at?: string
          crmv?: string | null
          especialidade?: string | null
          id?: string
          nome?: string
          telefone?: string | null
          user_id?: string
        }
        Relationships: []
      }
      sx_v2902d802cc0_assinaturas: {
        Row: {
          created_at: string
          data_de_vencimento: string
          id: string
          metodo: string
          plano: string
          status: string
          user_id: string
          valor_mensal: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          data_de_vencimento: string
          id?: string
          metodo: string
          plano: string
          status: string
          user_id?: string
          valor_mensal: number
        }
        Update: {
          created_at?: string
          data_de_vencimento?: string
          id?: string
          metodo?: string
          plano?: string
          status?: string
          user_id?: string
          valor_mensal?: number
        }
        Relationships: []
      }
      sx_v2902d802cc0_atividades: {
        Row: {
          assunto: string
          created_at: string
          data: string
          id: string
          notas: string | null
          tipo: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          assunto: string
          created_at?: string
          data: string
          id?: string
          notas?: string | null
          tipo: string
          user_id?: string
        }
        Update: {
          assunto?: string
          created_at?: string
          data?: string
          id?: string
          notas?: string | null
          tipo?: string
          user_id?: string
        }
        Relationships: []
      }
      sx_v2902d802cc0_clientes: {
        Row: {
          cargo: string | null
          created_at: string
          e_mail: string
          empresa_vinculada: string
          id: string
          nome: string
          status: string
          telefone: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          cargo?: string | null
          created_at?: string
          e_mail: string
          empresa_vinculada: string
          id?: string
          nome: string
          status: string
          telefone?: string | null
          user_id?: string
        }
        Update: {
          cargo?: string | null
          created_at?: string
          e_mail?: string
          empresa_vinculada?: string
          id?: string
          nome?: string
          status?: string
          telefone?: string | null
          user_id?: string
        }
        Relationships: []
      }
      sx_v2902d802cc0_empresas: {
        Row: {
          cidade_uf: string | null
          cnpj: string
          created_at: string
          id: string
          porte: string
          razao_social: string
          responsavel: string
          segmento: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          cidade_uf?: string | null
          cnpj: string
          created_at?: string
          id?: string
          porte: string
          razao_social: string
          responsavel: string
          segmento?: string | null
          user_id?: string
        }
        Update: {
          cidade_uf?: string | null
          cnpj?: string
          created_at?: string
          id?: string
          porte?: string
          razao_social?: string
          responsavel?: string
          segmento?: string | null
          user_id?: string
        }
        Relationships: []
      }
      sx_v2902d802cc0_oportunidades: {
        Row: {
          created_at: string
          estagio: string
          id: string
          previsao_de_fechamento: string
          probabilidade: number | null
          titulo: string
          user_id: string
          valor_em_r: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          estagio: string
          id?: string
          previsao_de_fechamento: string
          probabilidade?: number | null
          titulo: string
          user_id?: string
          valor_em_r: number
        }
        Update: {
          created_at?: string
          estagio?: string
          id?: string
          previsao_de_fechamento?: string
          probabilidade?: number | null
          titulo?: string
          user_id?: string
          valor_em_r?: number
        }
        Relationships: []
      }
      sx_v2938f674fd4_cartoes_de_credito: {
        Row: {
          bandeira: string | null
          created_at: string
          dia_de_fechamento: number
          dia_de_vencimento: number
          id: string
          limite_total: number
          nome_do_cartao: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          bandeira?: string | null
          created_at?: string
          dia_de_fechamento: number
          dia_de_vencimento: number
          id?: string
          limite_total: number
          nome_do_cartao: string
          user_id?: string
        }
        Update: {
          bandeira?: string | null
          created_at?: string
          dia_de_fechamento?: number
          dia_de_vencimento?: number
          id?: string
          limite_total?: number
          nome_do_cartao?: string
          user_id?: string
        }
        Relationships: []
      }
      sx_v2938f674fd4_contas_a_pagar: {
        Row: {
          created_at: string
          id: string
          nome_da_conta: string
          recorrente: string
          status_de_pagamento: string
          user_id: string
          valor: number
          vencimento: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          nome_da_conta: string
          recorrente: string
          status_de_pagamento: string
          user_id?: string
          valor: number
          vencimento: string
        }
        Update: {
          created_at?: string
          id?: string
          nome_da_conta?: string
          recorrente?: string
          status_de_pagamento?: string
          user_id?: string
          valor?: number
          vencimento?: string
        }
        Relationships: []
      }
      sx_v2938f674fd4_contas_e_carteiras: {
        Row: {
          created_at: string
          id: string
          instituicao: string | null
          nome_da_conta: string
          saldo_atual: number
          tipo: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          instituicao?: string | null
          nome_da_conta: string
          saldo_atual: number
          tipo: string
          user_id?: string
        }
        Update: {
          created_at?: string
          id?: string
          instituicao?: string | null
          nome_da_conta?: string
          saldo_atual?: number
          tipo?: string
          user_id?: string
        }
        Relationships: []
      }
      sx_v2938f674fd4_insights_da_ia: {
        Row: {
          created_at: string
          data_da_analise: string
          detalhes: string
          id: string
          tipo_de_insight: string
          titulo_da_analise: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          data_da_analise: string
          detalhes: string
          id?: string
          tipo_de_insight: string
          titulo_da_analise: string
          user_id?: string
        }
        Update: {
          created_at?: string
          data_da_analise?: string
          detalhes?: string
          id?: string
          tipo_de_insight?: string
          titulo_da_analise?: string
          user_id?: string
        }
        Relationships: []
      }
      sx_v2938f674fd4_metas_financeiras: {
        Row: {
          created_at: string
          id: string
          objetivo: string
          prazo_estimado: string | null
          user_id: string
          valor_acumulado: number
          valor_alvo: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          objetivo: string
          prazo_estimado?: string | null
          user_id?: string
          valor_acumulado: number
          valor_alvo: number
        }
        Update: {
          created_at?: string
          id?: string
          objetivo?: string
          prazo_estimado?: string | null
          user_id?: string
          valor_acumulado?: number
          valor_alvo?: number
        }
        Relationships: []
      }
      sx_v2938f674fd4_transacoes: {
        Row: {
          categoria: string
          created_at: string
          data: string
          descricao: string
          forma_de_pagamento: string | null
          id: string
          situacao: string
          tipo: string
          user_id: string
          valor: number
        }
        ComputedFields: never
        Insert: {
          categoria: string
          created_at?: string
          data: string
          descricao: string
          forma_de_pagamento?: string | null
          id?: string
          situacao: string
          tipo: string
          user_id?: string
          valor: number
        }
        Update: {
          categoria?: string
          created_at?: string
          data?: string
          descricao?: string
          forma_de_pagamento?: string | null
          id?: string
          situacao?: string
          tipo?: string
          user_id?: string
          valor?: number
        }
        Relationships: []
      }
      sx_v297750d763f_agendamentos: {
        Row: {
          created_at: string
          data_e_hora: string
          id: string
          responsavel: string | null
          status: string
          titulo: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          data_e_hora: string
          id?: string
          responsavel?: string | null
          status: string
          titulo: string
          user_id?: string
        }
        Update: {
          created_at?: string
          data_e_hora?: string
          id?: string
          responsavel?: string | null
          status?: string
          titulo?: string
          user_id?: string
        }
        Relationships: []
      }
      sx_v297750d763f_autenticacao: {
        Row: {
          acesso_com_login: string
          cadastro_de_conta: string | null
          created_at: string
          id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          acesso_com_login: string
          cadastro_de_conta?: string | null
          created_at?: string
          id?: string
          user_id?: string
        }
        Update: {
          acesso_com_login?: string
          cadastro_de_conta?: string | null
          created_at?: string
          id?: string
          user_id?: string
        }
        Relationships: []
      }
      sx_v297750d763f_pacientes: {
        Row: {
          created_at: string
          e_mail: string | null
          id: string
          nascimento: string | null
          nome: string
          status: string
          telefone: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          e_mail?: string | null
          id?: string
          nascimento?: string | null
          nome: string
          status: string
          telefone?: string | null
          user_id?: string
        }
        Update: {
          created_at?: string
          e_mail?: string | null
          id?: string
          nascimento?: string | null
          nome?: string
          status?: string
          telefone?: string | null
          user_id?: string
        }
        Relationships: []
      }
      sx_v297750d763f_prontuarios: {
        Row: {
          anotacao: string
          created_at: string
          data: string
          id: string
          paciente: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          anotacao: string
          created_at?: string
          data: string
          id?: string
          paciente: string
          user_id?: string
        }
        Update: {
          anotacao?: string
          created_at?: string
          data?: string
          id?: string
          paciente?: string
          user_id?: string
        }
        Relationships: []
      }
      sx_v297750d763f_tarefas: {
        Row: {
          created_at: string
          descricao: string | null
          id: string
          prazo: string | null
          status: string
          titulo: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          descricao?: string | null
          id?: string
          prazo?: string | null
          status: string
          titulo: string
          user_id?: string
        }
        Update: {
          created_at?: string
          descricao?: string | null
          id?: string
          prazo?: string | null
          status?: string
          titulo?: string
          user_id?: string
        }
        Relationships: []
      }
      sx_v2a0cf12abb7_agendamentos: {
        Row: {
          created_at: string
          data_e_hora: string
          id: string
          responsavel: string | null
          status: string
          titulo: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          data_e_hora: string
          id?: string
          responsavel?: string | null
          status: string
          titulo: string
          user_id?: string
        }
        Update: {
          created_at?: string
          data_e_hora?: string
          id?: string
          responsavel?: string | null
          status?: string
          titulo?: string
          user_id?: string
        }
        Relationships: []
      }
      sx_v2a0cf12abb7_autenticacao: {
        Row: {
          acesso_com_login: string
          cadastro_de_conta: string | null
          created_at: string
          id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          acesso_com_login: string
          cadastro_de_conta?: string | null
          created_at?: string
          id?: string
          user_id?: string
        }
        Update: {
          acesso_com_login?: string
          cadastro_de_conta?: string | null
          created_at?: string
          id?: string
          user_id?: string
        }
        Relationships: []
      }
      sx_v2a0cf12abb7_pacientes: {
        Row: {
          created_at: string
          e_mail: string | null
          id: string
          nascimento: string | null
          nome: string
          status: string
          telefone: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          e_mail?: string | null
          id?: string
          nascimento?: string | null
          nome: string
          status: string
          telefone?: string | null
          user_id?: string
        }
        Update: {
          created_at?: string
          e_mail?: string | null
          id?: string
          nascimento?: string | null
          nome?: string
          status?: string
          telefone?: string | null
          user_id?: string
        }
        Relationships: []
      }
      sx_v2a0cf12abb7_prontuarios: {
        Row: {
          anotacao: string
          created_at: string
          data: string
          id: string
          paciente: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          anotacao: string
          created_at?: string
          data: string
          id?: string
          paciente: string
          user_id?: string
        }
        Update: {
          anotacao?: string
          created_at?: string
          data?: string
          id?: string
          paciente?: string
          user_id?: string
        }
        Relationships: []
      }
      sx_v2a0cf12abb7_tarefas: {
        Row: {
          created_at: string
          descricao: string | null
          id: string
          prazo: string | null
          status: string
          titulo: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          descricao?: string | null
          id?: string
          prazo?: string | null
          status: string
          titulo: string
          user_id?: string
        }
        Update: {
          created_at?: string
          descricao?: string | null
          id?: string
          prazo?: string | null
          status?: string
          titulo?: string
          user_id?: string
        }
        Relationships: []
      }
      sx_v2b828641fb2_fretes: {
        Row: {
          created_at: string
          destino: string | null
          id: string
          origem: string
          status: string | null
          user_id: string
          valor: number | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          destino?: string | null
          id?: string
          origem: string
          status?: string | null
          user_id?: string
          valor?: number | null
        }
        Update: {
          created_at?: string
          destino?: string | null
          id?: string
          origem?: string
          status?: string | null
          user_id?: string
          valor?: number | null
        }
        Relationships: []
      }
      sx_v2b828641fb2_motoristas: {
        Row: {
          created_at: string
          id: string
          nome: string
          telefone: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          nome: string
          telefone?: string | null
          user_id?: string
        }
        Update: {
          created_at?: string
          id?: string
          nome?: string
          telefone?: string | null
          user_id?: string
        }
        Relationships: []
      }
      sx_v2b828641fb2_veiculos: {
        Row: {
          created_at: string
          id: string
          modelo: string | null
          placa: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          modelo?: string | null
          placa: string
          user_id?: string
        }
        Update: {
          created_at?: string
          id?: string
          modelo?: string | null
          placa?: string
          user_id?: string
        }
        Relationships: []
      }
      sx_v2cacd4145f0_biblioteca_de_roteiros: {
        Row: {
          anexo_de_audio_ou_referencia: string | null
          created_at: string
          descricao_do_enredo: string | null
          id: string
          nome_do_roteiro: string
          prompt_do_gerador: string | null
          tom_de_voz: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          anexo_de_audio_ou_referencia?: string | null
          created_at?: string
          descricao_do_enredo?: string | null
          id?: string
          nome_do_roteiro: string
          prompt_do_gerador?: string | null
          tom_de_voz?: string | null
          user_id?: string
        }
        Update: {
          anexo_de_audio_ou_referencia?: string | null
          created_at?: string
          descricao_do_enredo?: string | null
          id?: string
          nome_do_roteiro?: string
          prompt_do_gerador?: string | null
          tom_de_voz?: string | null
          user_id?: string
        }
        Relationships: []
      }
      sx_v2cacd4145f0_fila_de_renderizacao: {
        Row: {
          codigo_da_tarefa: string
          created_at: string
          id: string
          prioridade: string
          status: string
          tempo_estimado: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          codigo_da_tarefa: string
          created_at?: string
          id?: string
          prioridade: string
          status: string
          tempo_estimado: number
          user_id?: string
        }
        Update: {
          codigo_da_tarefa?: string
          created_at?: string
          id?: string
          prioridade?: string
          status?: string
          tempo_estimado?: number
          user_id?: string
        }
        Relationships: []
      }
      sx_v2cacd4145f0_itens_de_producao: {
        Row: {
          created_at: string
          id: string
          item: string
          projeto_de_video: string
          resultado: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          item: string
          projeto_de_video: string
          resultado: string
          user_id?: string
        }
        Update: {
          created_at?: string
          id?: string
          item?: string
          projeto_de_video?: string
          resultado?: string
          user_id?: string
        }
        Relationships: []
      }
      sx_v2cacd4145f0_projetos_de_video: {
        Row: {
          created_at: string
          custo_em_creditos: number
          duracao_em_segundos: number
          estilo_visual: string
          formato: string
          id: string
          roteiro: string
          status: string
          storyboard_ou_logo_da_marca: string | null
          titulo_do_video: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          custo_em_creditos: number
          duracao_em_segundos: number
          estilo_visual: string
          formato: string
          id?: string
          roteiro: string
          status: string
          storyboard_ou_logo_da_marca?: string | null
          titulo_do_video: string
          user_id?: string
        }
        Update: {
          created_at?: string
          custo_em_creditos?: number
          duracao_em_segundos?: number
          estilo_visual?: string
          formato?: string
          id?: string
          roteiro?: string
          status?: string
          storyboard_ou_logo_da_marca?: string | null
          titulo_do_video?: string
          user_id?: string
        }
        Relationships: []
      }
      sx_v2cbd41d9d5e_agendamentos: {
        Row: {
          created_at: string
          data_e_hora: string
          id: string
          paciente: string
          procedimento: string
          profissional: string
          status_da_consulta: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          data_e_hora: string
          id?: string
          paciente: string
          procedimento: string
          profissional: string
          status_da_consulta: string
          user_id?: string
        }
        Update: {
          created_at?: string
          data_e_hora?: string
          id?: string
          paciente?: string
          procedimento?: string
          profissional?: string
          status_da_consulta?: string
          user_id?: string
        }
        Relationships: []
      }
      sx_v2cbd41d9d5e_equipe: {
        Row: {
          cargo_especialidade: string
          comissao: number
          created_at: string
          id: string
          nome_profissional: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          cargo_especialidade: string
          comissao: number
          created_at?: string
          id?: string
          nome_profissional: string
          user_id?: string
        }
        Update: {
          cargo_especialidade?: string
          comissao?: number
          created_at?: string
          id?: string
          nome_profissional?: string
          user_id?: string
        }
        Relationships: []
      }
      sx_v2cbd41d9d5e_estoque: {
        Row: {
          created_at: string
          estoque_minimo: number
          id: string
          nome_do_produto: string
          quantidade_atual: number
          user_id: string
          validade: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          estoque_minimo: number
          id?: string
          nome_do_produto: string
          quantidade_atual: number
          user_id?: string
          validade?: string | null
        }
        Update: {
          created_at?: string
          estoque_minimo?: number
          id?: string
          nome_do_produto?: string
          quantidade_atual?: number
          user_id?: string
          validade?: string | null
        }
        Relationships: []
      }
      sx_v2cbd41d9d5e_financeiro: {
        Row: {
          created_at: string
          descricao: string
          forma_de_pagamento: string
          id: string
          situacao: string
          tipo: string
          user_id: string
          valor: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          descricao: string
          forma_de_pagamento: string
          id?: string
          situacao: string
          tipo: string
          user_id?: string
          valor: number
        }
        Update: {
          created_at?: string
          descricao?: string
          forma_de_pagamento?: string
          id?: string
          situacao?: string
          tipo?: string
          user_id?: string
          valor?: number
        }
        Relationships: []
      }
      sx_v2cbd41d9d5e_orcamentos_e_planos: {
        Row: {
          created_at: string
          etapa_do_orcamento: string
          id: string
          motivo_da_recusa: string | null
          titulo_do_plano: string
          user_id: string
          valor_total: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          etapa_do_orcamento: string
          id?: string
          motivo_da_recusa?: string | null
          titulo_do_plano: string
          user_id?: string
          valor_total: number
        }
        Update: {
          created_at?: string
          etapa_do_orcamento?: string
          id?: string
          motivo_da_recusa?: string | null
          titulo_do_plano?: string
          user_id?: string
          valor_total?: number
        }
        Relationships: []
      }
      sx_v2cbd41d9d5e_pacientes: {
        Row: {
          alergias_e_info_medicas: string | null
          cpf: string
          created_at: string
          data_de_nascimento: string
          id: string
          nome_completo: string
          status_do_cadastro: string
          user_id: string
          whatsapp: string
        }
        ComputedFields: never
        Insert: {
          alergias_e_info_medicas?: string | null
          cpf: string
          created_at?: string
          data_de_nascimento: string
          id?: string
          nome_completo: string
          status_do_cadastro: string
          user_id?: string
          whatsapp: string
        }
        Update: {
          alergias_e_info_medicas?: string | null
          cpf?: string
          created_at?: string
          data_de_nascimento?: string
          id?: string
          nome_completo?: string
          status_do_cadastro?: string
          user_id?: string
          whatsapp?: string
        }
        Relationships: []
      }
      sx_v2cbd41d9d5e_prontuarios: {
        Row: {
          created_at: string
          evolucao_clinica: string
          id: string
          odontograma_data: string
          paciente_id: string
          prescricoes: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          evolucao_clinica: string
          id?: string
          odontograma_data: string
          paciente_id: string
          prescricoes?: string | null
          user_id?: string
        }
        Update: {
          created_at?: string
          evolucao_clinica?: string
          id?: string
          odontograma_data?: string
          paciente_id?: string
          prescricoes?: string | null
          user_id?: string
        }
        Relationships: []
      }
      sx_v2cbd41d9d5e_unidades: {
        Row: {
          cnpj: string
          created_at: string
          endereco: string
          id: string
          nome_da_clinica: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          cnpj: string
          created_at?: string
          endereco: string
          id?: string
          nome_da_clinica: string
          user_id?: string
        }
        Update: {
          cnpj?: string
          created_at?: string
          endereco?: string
          id?: string
          nome_da_clinica?: string
          user_id?: string
        }
        Relationships: []
      }
      sx_v2d20f8ce027_consultas: {
        Row: {
          created_at: string
          data_hora: string | null
          id: string
          paciente: string
          status: string | null
          tipo: string | null
          user_id: string
          valor: number | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          data_hora?: string | null
          id?: string
          paciente: string
          status?: string | null
          tipo?: string | null
          user_id?: string
          valor?: number | null
        }
        Update: {
          created_at?: string
          data_hora?: string | null
          id?: string
          paciente?: string
          status?: string | null
          tipo?: string | null
          user_id?: string
          valor?: number | null
        }
        Relationships: []
      }
      sx_v2d20f8ce027_pacientes: {
        Row: {
          convenio: string | null
          created_at: string
          id: string
          nome: string
          prontuario: string | null
          telefone: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          convenio?: string | null
          created_at?: string
          id?: string
          nome: string
          prontuario?: string | null
          telefone?: string | null
          user_id?: string
        }
        Update: {
          convenio?: string | null
          created_at?: string
          id?: string
          nome?: string
          prontuario?: string | null
          telefone?: string | null
          user_id?: string
        }
        Relationships: []
      }
      sx_v2d20f8ce027_plantoes: {
        Row: {
          created_at: string
          data_plantao: string | null
          duracao_horas: string | null
          hospital: string
          id: string
          setor: string | null
          situacao: string | null
          user_id: string
          valor_liquido: number | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          data_plantao?: string | null
          duracao_horas?: string | null
          hospital: string
          id?: string
          setor?: string | null
          situacao?: string | null
          user_id?: string
          valor_liquido?: number | null
        }
        Update: {
          created_at?: string
          data_plantao?: string | null
          duracao_horas?: string | null
          hospital?: string
          id?: string
          setor?: string | null
          situacao?: string | null
          user_id?: string
          valor_liquido?: number | null
        }
        Relationships: []
      }
      sx_v2d20f8ce027_prescricoes: {
        Row: {
          created_at: string
          id: string
          medicamento: string | null
          observacoes: string | null
          paciente: string
          posologia: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          medicamento?: string | null
          observacoes?: string | null
          paciente: string
          posologia?: string | null
          user_id?: string
        }
        Update: {
          created_at?: string
          id?: string
          medicamento?: string | null
          observacoes?: string | null
          paciente?: string
          posologia?: string | null
          user_id?: string
        }
        Relationships: []
      }
      sx_v2d3d7cb2b40_manutencao: {
        Row: {
          created_at: string
          dados: string | null
          id: string
          oficina: string | null
          tipo_de_servico: string | null
          user_id: string
          valor: number | null
          veiculo: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          dados?: string | null
          id?: string
          oficina?: string | null
          tipo_de_servico?: string | null
          user_id?: string
          valor?: number | null
          veiculo: string
        }
        Update: {
          created_at?: string
          dados?: string | null
          id?: string
          oficina?: string | null
          tipo_de_servico?: string | null
          user_id?: string
          valor?: number | null
          veiculo?: string
        }
        Relationships: []
      }
      sx_v2d3d7cb2b40_ocorrencia: {
        Row: {
          created_at: string
          dados: string | null
          descricao: string | null
          gravidade: string | null
          id: string
          user_id: string
          veiculo: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          dados?: string | null
          descricao?: string | null
          gravidade?: string | null
          id?: string
          user_id?: string
          veiculo: string
        }
        Update: {
          created_at?: string
          dados?: string | null
          descricao?: string | null
          gravidade?: string | null
          id?: string
          user_id?: string
          veiculo?: string
        }
        Relationships: []
      }
      sx_v2d3d7cb2b40_veiculo: {
        Row: {
          created_at: string
          id: string
          modelo: string | null
          motorista: string | null
          placa: string
          quilometragem: string | null
          status: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          modelo?: string | null
          motorista?: string | null
          placa: string
          quilometragem?: string | null
          status?: string | null
          user_id?: string
        }
        Update: {
          created_at?: string
          id?: string
          modelo?: string | null
          motorista?: string | null
          placa?: string
          quilometragem?: string | null
          status?: string | null
          user_id?: string
        }
        Relationships: []
      }
      sx_v2d57cb7ed0f_assinantes: {
        Row: {
          cpf: string | null
          created_at: string
          id: string
          nome: string
          plano: string | null
          status: string | null
          telefone: string | null
          user_id: string
          valor_mensal: number | null
        }
        ComputedFields: never
        Insert: {
          cpf?: string | null
          created_at?: string
          id?: string
          nome: string
          plano?: string | null
          status?: string | null
          telefone?: string | null
          user_id?: string
          valor_mensal?: number | null
        }
        Update: {
          cpf?: string | null
          created_at?: string
          id?: string
          nome?: string
          plano?: string | null
          status?: string | null
          telefone?: string | null
          user_id?: string
          valor_mensal?: number | null
        }
        Relationships: []
      }
      sx_v2d57cb7ed0f_atracoes: {
        Row: {
          capacidade_por_hora: number | null
          created_at: string
          id: string
          nome: string
          status: string | null
          tipo: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          capacidade_por_hora?: number | null
          created_at?: string
          id?: string
          nome: string
          status?: string | null
          tipo?: string | null
          user_id?: string
        }
        Update: {
          capacidade_por_hora?: number | null
          created_at?: string
          id?: string
          nome?: string
          status?: string | null
          tipo?: string | null
          user_id?: string
        }
        Relationships: []
      }
      sx_v2d57cb7ed0f_ingressos: {
        Row: {
          created_at: string
          data_da_visita: string | null
          id: string
          status: string | null
          tipo: string | null
          user_id: string
          valor: number | null
          visitante: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          data_da_visita?: string | null
          id?: string
          status?: string | null
          tipo?: string | null
          user_id?: string
          valor?: number | null
          visitante: string
        }
        Update: {
          created_at?: string
          data_da_visita?: string | null
          id?: string
          status?: string | null
          tipo?: string | null
          user_id?: string
          valor?: number | null
          visitante?: string
        }
        Relationships: []
      }
      sx_v2d57cb7ed0f_itens_de_inspecao: {
        Row: {
          created_at: string
          id: string
          item: string
          manutencao: string
          resultado: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          item: string
          manutencao: string
          resultado?: string | null
          user_id?: string
        }
        Update: {
          created_at?: string
          id?: string
          item?: string
          manutencao?: string
          resultado?: string | null
          user_id?: string
        }
        Relationships: []
      }
      sx_v2d57cb7ed0f_manutencoes: {
        Row: {
          atracao: string
          created_at: string
          custo: number | null
          data: string | null
          id: string
          responsavel: string | null
          status: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          atracao: string
          created_at?: string
          custo?: number | null
          data?: string | null
          id?: string
          responsavel?: string | null
          status?: string | null
          user_id?: string
        }
        Update: {
          atracao?: string
          created_at?: string
          custo?: number | null
          data?: string | null
          id?: string
          responsavel?: string | null
          status?: string | null
          user_id?: string
        }
        Relationships: []
      }
      sx_v2dda2f46032_consultas: {
        Row: {
          created_at: string
          data_e_hora: string
          especialidade: string
          id: string
          medico_responsavel: string
          paciente: string
          status: string
          user_id: string
          valor: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          data_e_hora: string
          especialidade: string
          id?: string
          medico_responsavel: string
          paciente: string
          status: string
          user_id?: string
          valor: number
        }
        Update: {
          created_at?: string
          data_e_hora?: string
          especialidade?: string
          id?: string
          medico_responsavel?: string
          paciente?: string
          status?: string
          user_id?: string
          valor?: number
        }
        Relationships: []
      }
      sx_v2dda2f46032_pacientes: {
        Row: {
          alergias: string | null
          convenio: string | null
          cpf: string
          created_at: string
          data_de_nascimento: string
          id: string
          nome_completo: string
          telefone: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          alergias?: string | null
          convenio?: string | null
          cpf: string
          created_at?: string
          data_de_nascimento: string
          id?: string
          nome_completo: string
          telefone: string
          user_id?: string
        }
        Update: {
          alergias?: string | null
          convenio?: string | null
          cpf?: string
          created_at?: string
          data_de_nascimento?: string
          id?: string
          nome_completo?: string
          telefone?: string
          user_id?: string
        }
        Relationships: []
      }
      sx_v2dda2f46032_pagamentos: {
        Row: {
          created_at: string
          forma_de_pagamento: string
          id: string
          paciente: string
          procedimento: string
          status_do_pagamento: string
          user_id: string
          valor: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          forma_de_pagamento: string
          id?: string
          paciente: string
          procedimento: string
          status_do_pagamento: string
          user_id?: string
          valor: number
        }
        Update: {
          created_at?: string
          forma_de_pagamento?: string
          id?: string
          paciente?: string
          procedimento?: string
          status_do_pagamento?: string
          user_id?: string
          valor?: number
        }
        Relationships: []
      }
      sx_v2dda2f46032_prescricoes: {
        Row: {
          created_at: string
          dosagem: string
          frequencia: string
          id: string
          medicamento: string
          observacoes_clinicas: string | null
          paciente: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          dosagem: string
          frequencia: string
          id?: string
          medicamento: string
          observacoes_clinicas?: string | null
          paciente: string
          user_id?: string
        }
        Update: {
          created_at?: string
          dosagem?: string
          frequencia?: string
          id?: string
          medicamento?: string
          observacoes_clinicas?: string | null
          paciente?: string
          user_id?: string
        }
        Relationships: []
      }
      sx_v2ddd0cf422c_agendamentos: {
        Row: {
          created_at: string
          data_e_hora: string | null
          id: string
          status: string | null
          titulo: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          data_e_hora?: string | null
          id?: string
          status?: string | null
          titulo: string
          user_id?: string
        }
        Update: {
          created_at?: string
          data_e_hora?: string | null
          id?: string
          status?: string | null
          titulo?: string
          user_id?: string
        }
        Relationships: []
      }
      sx_v2ddd0cf422c_pacientes: {
        Row: {
          created_at: string
          e_mail: string | null
          id: string
          nome: string
          telefone: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          e_mail?: string | null
          id?: string
          nome: string
          telefone?: string | null
          user_id?: string
        }
        Update: {
          created_at?: string
          e_mail?: string | null
          id?: string
          nome?: string
          telefone?: string | null
          user_id?: string
        }
        Relationships: []
      }
      sx_v2e10e1fab9e_acesso_direto: {
        Row: {
          cadastro: string | null
          created_at: string
          id: string
          login: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          cadastro?: string | null
          created_at?: string
          id?: string
          login: string
          user_id?: string
        }
        Update: {
          cadastro?: string | null
          created_at?: string
          id?: string
          login?: string
          user_id?: string
        }
        Relationships: []
      }
      sx_v2e10e1fab9e_agendamentos: {
        Row: {
          created_at: string
          data_e_hora: string
          id: string
          responsavel: string | null
          status: string
          titulo: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          data_e_hora: string
          id?: string
          responsavel?: string | null
          status: string
          titulo: string
          user_id?: string
        }
        Update: {
          created_at?: string
          data_e_hora?: string
          id?: string
          responsavel?: string | null
          status?: string
          titulo?: string
          user_id?: string
        }
        Relationships: []
      }
      sx_v2e10e1fab9e_pacientes: {
        Row: {
          created_at: string
          e_mail: string | null
          id: string
          nascimento: string | null
          nome: string
          status: string
          telefone: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          e_mail?: string | null
          id?: string
          nascimento?: string | null
          nome: string
          status: string
          telefone?: string | null
          user_id?: string
        }
        Update: {
          created_at?: string
          e_mail?: string | null
          id?: string
          nascimento?: string | null
          nome?: string
          status?: string
          telefone?: string | null
          user_id?: string
        }
        Relationships: []
      }
      sx_v2e10e1fab9e_prontuarios: {
        Row: {
          anotacao: string
          created_at: string
          data: string
          id: string
          paciente: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          anotacao: string
          created_at?: string
          data: string
          id?: string
          paciente: string
          user_id?: string
        }
        Update: {
          anotacao?: string
          created_at?: string
          data?: string
          id?: string
          paciente?: string
          user_id?: string
        }
        Relationships: []
      }
      sx_v2e10e1fab9e_tarefas: {
        Row: {
          created_at: string
          descricao: string | null
          id: string
          prazo: string | null
          status: string
          titulo: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          descricao?: string | null
          id?: string
          prazo?: string | null
          status: string
          titulo: string
          user_id?: string
        }
        Update: {
          created_at?: string
          descricao?: string | null
          id?: string
          prazo?: string | null
          status?: string
          titulo?: string
          user_id?: string
        }
        Relationships: []
      }
      sx_v2e3e5fea6c2_consultas: {
        Row: {
          created_at: string
          data_e_horario: string
          especialidade: string
          id: string
          medico_responsavel: string
          paciente_vinculado: string
          status: string
          user_id: string
          valor_em_r: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          data_e_horario: string
          especialidade: string
          id?: string
          medico_responsavel: string
          paciente_vinculado: string
          status: string
          user_id?: string
          valor_em_r: number
        }
        Update: {
          created_at?: string
          data_e_horario?: string
          especialidade?: string
          id?: string
          medico_responsavel?: string
          paciente_vinculado?: string
          status?: string
          user_id?: string
          valor_em_r?: number
        }
        Relationships: []
      }
      sx_v2e3e5fea6c2_faturamento_clinico: {
        Row: {
          created_at: string
          data_de_vencimento: string
          id: string
          receita_prevista: number
          receita_realizada: number
          referencia: string
          tipo: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          data_de_vencimento: string
          id?: string
          receita_prevista: number
          receita_realizada: number
          referencia: string
          tipo: string
          user_id?: string
        }
        Update: {
          created_at?: string
          data_de_vencimento?: string
          id?: string
          receita_prevista?: number
          receita_realizada?: number
          referencia?: string
          tipo?: string
          user_id?: string
        }
        Relationships: []
      }
      sx_v2e3e5fea6c2_pacientes: {
        Row: {
          convenio: string
          cpf: string
          created_at: string
          data_de_nascimento: string
          historico_alergico: string | null
          id: string
          nome_completo: string
          telefone: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          convenio: string
          cpf: string
          created_at?: string
          data_de_nascimento: string
          historico_alergico?: string | null
          id?: string
          nome_completo: string
          telefone: string
          user_id?: string
        }
        Update: {
          convenio?: string
          cpf?: string
          created_at?: string
          data_de_nascimento?: string
          historico_alergico?: string | null
          id?: string
          nome_completo?: string
          telefone?: string
          user_id?: string
        }
        Relationships: []
      }
      sx_v2e3e5fea6c2_procedimentos: {
        Row: {
          categoria: string
          created_at: string
          custo_em_r: number
          duracao_em_minutos: number
          id: string
          nome_do_procedimento: string
          status: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          categoria: string
          created_at?: string
          custo_em_r: number
          duracao_em_minutos: number
          id?: string
          nome_do_procedimento: string
          status: string
          user_id?: string
        }
        Update: {
          categoria?: string
          created_at?: string
          custo_em_r?: number
          duracao_em_minutos?: number
          id?: string
          nome_do_procedimento?: string
          status?: string
          user_id?: string
        }
        Relationships: []
      }
      sx_v2e3e5fea6c2_prontuarios: {
        Row: {
          created_at: string
          data_de_registro: string
          diagnostico_cid_10: string
          id: string
          paciente: string
          prescricao_medica: string
          queixa_principal: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          data_de_registro: string
          diagnostico_cid_10: string
          id?: string
          paciente: string
          prescricao_medica: string
          queixa_principal: string
          user_id?: string
        }
        Update: {
          created_at?: string
          data_de_registro?: string
          diagnostico_cid_10?: string
          id?: string
          paciente?: string
          prescricao_medica?: string
          queixa_principal?: string
          user_id?: string
        }
        Relationships: []
      }
      sx_v2efa61be0c3_cadastro_do_animal: {
        Row: {
          alergias_informadas: string | null
          created_at: string
          data_de_nascimento: string | null
          especie: string | null
          historico_de_servicos: string | null
          id: string
          imagens: string | null
          nome: string
          observacoes: string | null
          peso: string | null
          raca: string | null
          sexo: string | null
          user_id: string
          vacinas_registradas: string | null
        }
        ComputedFields: never
        Insert: {
          alergias_informadas?: string | null
          created_at?: string
          data_de_nascimento?: string | null
          especie?: string | null
          historico_de_servicos?: string | null
          id?: string
          imagens?: string | null
          nome: string
          observacoes?: string | null
          peso?: string | null
          raca?: string | null
          sexo?: string | null
          user_id?: string
          vacinas_registradas?: string | null
        }
        Update: {
          alergias_informadas?: string | null
          created_at?: string
          data_de_nascimento?: string | null
          especie?: string | null
          historico_de_servicos?: string | null
          id?: string
          imagens?: string | null
          nome?: string
          observacoes?: string | null
          peso?: string | null
          raca?: string | null
          sexo?: string | null
          user_id?: string
          vacinas_registradas?: string | null
        }
        Relationships: []
      }
      sx_v2efa61be0c3_cadastro_do_cliente: {
        Row: {
          alergias_informadas: string | null
          cpf_ou_cnpj_opcional: string | null
          created_at: string
          data_de_cadastro: string | null
          data_de_nascimento: string | null
          e_mail: string | null
          endereco: string | null
          especie: string | null
          historico_de_compras: string | null
          historico_de_servicos: string | null
          historico_financeiro: string | null
          id: string
          imagens: string | null
          nome: string | null
          nome_completo: string
          observacoes: string | null
          peso: string | null
          raca: string | null
          sexo: string | null
          telefone: string | null
          user_id: string
          vacinas_registradas: string | null
          whatsapp: string | null
        }
        ComputedFields: never
        Insert: {
          alergias_informadas?: string | null
          cpf_ou_cnpj_opcional?: string | null
          created_at?: string
          data_de_cadastro?: string | null
          data_de_nascimento?: string | null
          e_mail?: string | null
          endereco?: string | null
          especie?: string | null
          historico_de_compras?: string | null
          historico_de_servicos?: string | null
          historico_financeiro?: string | null
          id?: string
          imagens?: string | null
          nome?: string | null
          nome_completo: string
          observacoes?: string | null
          peso?: string | null
          raca?: string | null
          sexo?: string | null
          telefone?: string | null
          user_id?: string
          vacinas_registradas?: string | null
          whatsapp?: string | null
        }
        Update: {
          alergias_informadas?: string | null
          cpf_ou_cnpj_opcional?: string | null
          created_at?: string
          data_de_cadastro?: string | null
          data_de_nascimento?: string | null
          e_mail?: string | null
          endereco?: string | null
          especie?: string | null
          historico_de_compras?: string | null
          historico_de_servicos?: string | null
          historico_financeiro?: string | null
          id?: string
          imagens?: string | null
          nome?: string | null
          nome_completo?: string
          observacoes?: string | null
          peso?: string | null
          raca?: string | null
          sexo?: string | null
          telefone?: string | null
          user_id?: string
          vacinas_registradas?: string | null
          whatsapp?: string | null
        }
        Relationships: []
      }
      sx_v2efa61be0c3_diretrizes: {
        Row: {
          acessibilidade: string | null
          confirmacoes_de_acoes_criticas: string | null
          created_at: string
          dashboard_moderno: string | null
          design_minimalista: string
          estados_de_carregamento: string | null
          experiencia_mobile: string | null
          graficos_elegantes: string | null
          hierarquia_visual_clara: string | null
          id: string
          mensagens_de_erro_claras: string | null
          responsividade_completa: string | null
          sidebar_inteligente: string | null
          tabelas_avancadas: string | null
          tipografia_profissional: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          acessibilidade?: string | null
          confirmacoes_de_acoes_criticas?: string | null
          created_at?: string
          dashboard_moderno?: string | null
          design_minimalista: string
          estados_de_carregamento?: string | null
          experiencia_mobile?: string | null
          graficos_elegantes?: string | null
          hierarquia_visual_clara?: string | null
          id?: string
          mensagens_de_erro_claras?: string | null
          responsividade_completa?: string | null
          sidebar_inteligente?: string | null
          tabelas_avancadas?: string | null
          tipografia_profissional?: string | null
          user_id?: string
        }
        Update: {
          acessibilidade?: string | null
          confirmacoes_de_acoes_criticas?: string | null
          created_at?: string
          dashboard_moderno?: string | null
          design_minimalista?: string
          estados_de_carregamento?: string | null
          experiencia_mobile?: string | null
          graficos_elegantes?: string | null
          hierarquia_visual_clara?: string | null
          id?: string
          mensagens_de_erro_claras?: string | null
          responsividade_completa?: string | null
          sidebar_inteligente?: string | null
          tabelas_avancadas?: string | null
          tipografia_profissional?: string | null
          user_id?: string
        }
        Relationships: []
      }
      sx_v2efa61be0c3_vendas: {
        Row: {
          created_at: string
          descontos: string
          id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          descontos: string
          id?: string
          user_id?: string
        }
        Update: {
          created_at?: string
          descontos?: string
          id?: string
          user_id?: string
        }
        Relationships: []
      }
      sx_v2f202260001_registros: {
        Row: {
          created_at: string
          id: string
          nome: string
          user_id: string
          valor: number | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          nome: string
          user_id?: string
          valor?: number | null
        }
        Update: {
          created_at?: string
          id?: string
          nome?: string
          user_id?: string
          valor?: number | null
        }
        Relationships: []
      }
      sx_v2f63f703211_categoria: {
        Row: {
          created_at: string
          escavadeira: string
          id: string
          pa_carregadeira: string | null
          retroescavadeira: string | null
          rolo_compactador: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          escavadeira: string
          id?: string
          pa_carregadeira?: string | null
          retroescavadeira?: string | null
          rolo_compactador?: string | null
          user_id?: string
        }
        Update: {
          created_at?: string
          escavadeira?: string
          id?: string
          pa_carregadeira?: string | null
          retroescavadeira?: string | null
          rolo_compactador?: string | null
          user_id?: string
        }
        Relationships: []
      }
      sx_v2f63f703211_mes: {
        Row: {
          ate_15_maquinas_ativas: string
          checklist_diario: string | null
          controle_de_contratos: string | null
          created_at: string
          id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          ate_15_maquinas_ativas: string
          checklist_diario?: string | null
          controle_de_contratos?: string | null
          created_at?: string
          id?: string
          user_id?: string
        }
        Update: {
          ate_15_maquinas_ativas?: string
          checklist_diario?: string | null
          controle_de_contratos?: string | null
          created_at?: string
          id?: string
          user_id?: string
        }
        Relationships: []
      }
      sx_v2f63f703211_situacao: {
        Row: {
          ativo: string
          cancelado: string | null
          created_at: string
          finalizado: string | null
          id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          ativo: string
          cancelado?: string | null
          created_at?: string
          finalizado?: string | null
          id?: string
          user_id?: string
        }
        Update: {
          ativo?: string
          cancelado?: string | null
          created_at?: string
          finalizado?: string | null
          id?: string
          user_id?: string
        }
        Relationships: []
      }
      sx_v2f63f703211_status_operacional: {
        Row: {
          alugada: string | null
          created_at: string
          disponivel: string
          em_manutencao: string | null
          id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          alugada?: string | null
          created_at?: string
          disponivel: string
          em_manutencao?: string | null
          id?: string
          user_id?: string
        }
        Update: {
          alugada?: string | null
          created_at?: string
          disponivel?: string
          em_manutencao?: string | null
          id?: string
          user_id?: string
        }
        Relationships: []
      }
      sx_v2f6931cd629_atendimentos: {
        Row: {
          created_at: string
          data: string | null
          horario: string | null
          id: string
          paciente: string
          profissional: string | null
          status: string | null
          user_id: string
          valor: number | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          data?: string | null
          horario?: string | null
          id?: string
          paciente: string
          profissional?: string | null
          status?: string | null
          user_id?: string
          valor?: number | null
        }
        Update: {
          created_at?: string
          data?: string | null
          horario?: string | null
          id?: string
          paciente?: string
          profissional?: string | null
          status?: string | null
          user_id?: string
          valor?: number | null
        }
        Relationships: []
      }
      sx_v2f6931cd629_fornecedores: {
        Row: {
          categoria: string | null
          cnpj: string | null
          created_at: string
          id: string
          nome: string
          telefone: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          categoria?: string | null
          cnpj?: string | null
          created_at?: string
          id?: string
          nome: string
          telefone?: string | null
          user_id?: string
        }
        Update: {
          categoria?: string | null
          cnpj?: string | null
          created_at?: string
          id?: string
          nome?: string
          telefone?: string | null
          user_id?: string
        }
        Relationships: []
      }
      sx_v2f6931cd629_fxcaixa: {
        Row: {
          created_at: string
          data: string | null
          descricao: string
          id: string
          tipo: string | null
          user_id: string
          valor: number | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          data?: string | null
          descricao: string
          id?: string
          tipo?: string | null
          user_id?: string
          valor?: number | null
        }
        Update: {
          created_at?: string
          data?: string | null
          descricao?: string
          id?: string
          tipo?: string | null
          user_id?: string
          valor?: number | null
        }
        Relationships: []
      }
      sx_v2f6931cd629_fxprodutos: {
        Row: {
          created_at: string
          estoque: number | null
          id: string
          nome: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          estoque?: number | null
          id?: string
          nome: string
          user_id?: string
        }
        Update: {
          created_at?: string
          estoque?: number | null
          id?: string
          nome?: string
          user_id?: string
        }
        Relationships: []
      }
      sx_v2f6931cd629_fxvendas: {
        Row: {
          created_at: string
          fxproduto: string
          id: string
          quantidade: number | null
          status: string | null
          user_id: string
          valor: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          fxproduto: string
          id?: string
          quantidade?: number | null
          status?: string | null
          user_id?: string
          valor: number
        }
        Update: {
          created_at?: string
          fxproduto?: string
          id?: string
          quantidade?: number | null
          status?: string | null
          user_id?: string
          valor?: number
        }
        Relationships: []
      }
      sx_v2f6931cd629_pacientes: {
        Row: {
          convenio: string | null
          cpf: string | null
          created_at: string
          diagnostico: string | null
          e_mail: string | null
          id: string
          nascimento: string | null
          nome: string
          plano_de_saude: string | null
          telefone: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          convenio?: string | null
          cpf?: string | null
          created_at?: string
          diagnostico?: string | null
          e_mail?: string | null
          id?: string
          nascimento?: string | null
          nome: string
          plano_de_saude?: string | null
          telefone?: string | null
          user_id?: string
        }
        Update: {
          convenio?: string | null
          cpf?: string | null
          created_at?: string
          diagnostico?: string | null
          e_mail?: string | null
          id?: string
          nascimento?: string | null
          nome?: string
          plano_de_saude?: string | null
          telefone?: string | null
          user_id?: string
        }
        Relationships: []
      }
      sx_v2f6931cd629_prontuarios: {
        Row: {
          conduta: string | null
          created_at: string
          data: string | null
          evolucao: string | null
          id: string
          paciente: string
          queixa: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          conduta?: string | null
          created_at?: string
          data?: string | null
          evolucao?: string | null
          id?: string
          paciente: string
          queixa?: string | null
          user_id?: string
        }
        Update: {
          conduta?: string | null
          created_at?: string
          data?: string | null
          evolucao?: string | null
          id?: string
          paciente?: string
          queixa?: string | null
          user_id?: string
        }
        Relationships: []
      }
      sx_v2fcf7551425_biblioteca_de_roteiros: {
        Row: {
          anexo_de_audio_ou_referencia: string | null
          created_at: string
          descricao_do_enredo: string | null
          id: string
          nome_do_roteiro: string
          prompt_do_gerador: string | null
          tom_de_voz: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          anexo_de_audio_ou_referencia?: string | null
          created_at?: string
          descricao_do_enredo?: string | null
          id?: string
          nome_do_roteiro: string
          prompt_do_gerador?: string | null
          tom_de_voz?: string | null
          user_id?: string
        }
        Update: {
          anexo_de_audio_ou_referencia?: string | null
          created_at?: string
          descricao_do_enredo?: string | null
          id?: string
          nome_do_roteiro?: string
          prompt_do_gerador?: string | null
          tom_de_voz?: string | null
          user_id?: string
        }
        Relationships: []
      }
      sx_v2fcf7551425_fila_de_renderizacao: {
        Row: {
          codigo_da_tarefa: string
          created_at: string
          id: string
          prioridade: string | null
          status: string | null
          tempo_estimado: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          codigo_da_tarefa: string
          created_at?: string
          id?: string
          prioridade?: string | null
          status?: string | null
          tempo_estimado?: string | null
          user_id?: string
        }
        Update: {
          codigo_da_tarefa?: string
          created_at?: string
          id?: string
          prioridade?: string | null
          status?: string | null
          tempo_estimado?: string | null
          user_id?: string
        }
        Relationships: []
      }
      sx_v2fcf7551425_projetos_de_video: {
        Row: {
          created_at: string
          custo_em_creditos: number | null
          duracao_em_segundos: string | null
          estilo_visual: string | null
          formato: string | null
          id: string
          status: string | null
          titulo_do_video: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          custo_em_creditos?: number | null
          duracao_em_segundos?: string | null
          estilo_visual?: string | null
          formato?: string | null
          id?: string
          status?: string | null
          titulo_do_video: string
          user_id?: string
        }
        Update: {
          created_at?: string
          custo_em_creditos?: number | null
          duracao_em_segundos?: string | null
          estilo_visual?: string | null
          formato?: string | null
          id?: string
          status?: string | null
          titulo_do_video?: string
          user_id?: string
        }
        Relationships: []
      }
      system_entities: {
        Row: {
          created_at: string
          id: string
          label: string | null
          name: string
          order_index: number
          relations: NonNullable<Json>
          schema: NonNullable<Json>
          spec_id: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          label?: string | null
          name: string
          order_index?: number
          relations?: NonNullable<Json>
          schema?: NonNullable<Json>
          spec_id: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          label?: string | null
          name?: string
          order_index?: number
          relations?: NonNullable<Json>
          schema?: NonNullable<Json>
          spec_id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "system_entities_spec_id_fkey"
            columns: ["spec_id"]
            isOneToOne: false
            referencedRelation: "system_specs"
            referencedColumns: ["id"]
          },
        ]
      }
      system_flows: {
        Row: {
          action: NonNullable<Json>
          created_at: string
          entity_name: string
          from_state: string
          guards: NonNullable<Json>
          id: string
          spec_id: string
          to_state: string
          trigger: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          action?: NonNullable<Json>
          created_at?: string
          entity_name: string
          from_state: string
          guards?: NonNullable<Json>
          id?: string
          spec_id: string
          to_state: string
          trigger: string
          user_id: string
        }
        Update: {
          action?: NonNullable<Json>
          created_at?: string
          entity_name?: string
          from_state?: string
          guards?: NonNullable<Json>
          id?: string
          spec_id?: string
          to_state?: string
          trigger?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "system_flows_spec_id_fkey"
            columns: ["spec_id"]
            isOneToOne: false
            referencedRelation: "system_specs"
            referencedColumns: ["id"]
          },
        ]
      }
      system_learning_patterns: {
        Row: {
          category: string
          created_at: string
          example: NonNullable<Json>
          fail_count: number
          id: string
          kind: string
          pattern: string
          success_count: number
          updated_at: string
          weight: number
        }
        ComputedFields: never
        Insert: {
          category: string
          created_at?: string
          example?: NonNullable<Json>
          fail_count?: number
          id?: string
          kind?: string
          pattern: string
          success_count?: number
          updated_at?: string
          weight?: number
        }
        Update: {
          category?: string
          created_at?: string
          example?: NonNullable<Json>
          fail_count?: number
          id?: string
          kind?: string
          pattern?: string
          success_count?: number
          updated_at?: string
          weight?: number
        }
        Relationships: []
      }
      system_permissions: {
        Row: {
          can_create: boolean
          can_delete: boolean
          can_transition: boolean
          can_update: boolean
          can_view: boolean
          created_at: string
          entity_name: string
          id: string
          role_name: string
          spec_id: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          can_create?: boolean
          can_delete?: boolean
          can_transition?: boolean
          can_update?: boolean
          can_view?: boolean
          created_at?: string
          entity_name: string
          id?: string
          role_name: string
          spec_id: string
          updated_at?: string
          user_id: string
        }
        Update: {
          can_create?: boolean
          can_delete?: boolean
          can_transition?: boolean
          can_update?: boolean
          can_view?: boolean
          created_at?: string
          entity_name?: string
          id?: string
          role_name?: string
          spec_id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "system_permissions_spec_id_fkey"
            columns: ["spec_id"]
            isOneToOne: false
            referencedRelation: "system_specs"
            referencedColumns: ["id"]
          },
        ]
      }
      system_records: {
        Row: {
          created_at: string
          data: NonNullable<Json>
          entity_name: string
          id: string
          order_index: number
          parent_id: string | null
          spec_id: string
          state: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          data?: NonNullable<Json>
          entity_name: string
          id?: string
          order_index?: number
          parent_id?: string | null
          spec_id: string
          state?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          data?: NonNullable<Json>
          entity_name?: string
          id?: string
          order_index?: number
          parent_id?: string | null
          spec_id?: string
          state?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "system_records_parent_id_fkey"
            columns: ["parent_id"]
            isOneToOne: false
            referencedRelation: "system_records"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "system_records_spec_id_fkey"
            columns: ["spec_id"]
            isOneToOne: false
            referencedRelation: "system_specs"
            referencedColumns: ["id"]
          },
        ]
      }
      system_roles: {
        Row: {
          created_at: string
          description: string | null
          id: string
          is_default: boolean
          label: string | null
          name: string
          spec_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description?: string | null
          id?: string
          is_default?: boolean
          label?: string | null
          name: string
          spec_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          description?: string | null
          id?: string
          is_default?: boolean
          label?: string | null
          name?: string
          spec_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "system_roles_spec_id_fkey"
            columns: ["spec_id"]
            isOneToOne: false
            referencedRelation: "system_specs"
            referencedColumns: ["id"]
          },
        ]
      }
      system_specs: {
        Row: {
          created_at: string
          id: string
          intention: NonNullable<Json>
          manifest: NonNullable<Json>
          project_id: string
          system_type: string
          updated_at: string
          user_id: string
          version: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          intention?: NonNullable<Json>
          manifest?: NonNullable<Json>
          project_id: string
          system_type: string
          updated_at?: string
          user_id: string
          version?: number
        }
        Update: {
          created_at?: string
          id?: string
          intention?: NonNullable<Json>
          manifest?: NonNullable<Json>
          project_id?: string
          system_type?: string
          updated_at?: string
          user_id?: string
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "system_specs_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "ai_builder_projects"
            referencedColumns: ["id"]
          },
        ]
      }
      system_states: {
        Row: {
          created_at: string
          entity_name: string
          id: string
          is_initial: boolean
          is_terminal: boolean
          label: string | null
          metadata: NonNullable<Json>
          name: string
          spec_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          entity_name: string
          id?: string
          is_initial?: boolean
          is_terminal?: boolean
          label?: string | null
          metadata?: NonNullable<Json>
          name: string
          spec_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          entity_name?: string
          id?: string
          is_initial?: boolean
          is_terminal?: boolean
          label?: string | null
          metadata?: NonNullable<Json>
          name?: string
          spec_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "system_states_spec_id_fkey"
            columns: ["spec_id"]
            isOneToOne: false
            referencedRelation: "system_specs"
            referencedColumns: ["id"]
          },
        ]
      }
      tasks: {
        Row: {
          created_at: string
          description: string | null
          due_date: string | null
          id: string
          priority: Database["public"]["Enums"]["task_priority"]
          status: Database["public"]["Enums"]["task_status"]
          title: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description?: string | null
          due_date?: string | null
          id?: string
          priority?: Database["public"]["Enums"]["task_priority"]
          status?: Database["public"]["Enums"]["task_status"]
          title: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          description?: string | null
          due_date?: string | null
          id?: string
          priority?: Database["public"]["Enums"]["task_priority"]
          status?: Database["public"]["Enums"]["task_status"]
          title?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      team_members: {
        Row: {
          created_at: string
          id: string
          role: string
          team_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          role?: string
          team_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          role?: string
          team_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "team_members_team_id_fkey"
            columns: ["team_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["id"]
          },
        ]
      }
      teams: {
        Row: {
          created_at: string
          id: string
          name: string
          owner_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          name: string
          owner_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          name?: string
          owner_id?: string
          updated_at?: string
        }
        Relationships: []
      }
      terms_acceptances: {
        Row: {
          accepted_at: string
          context: string
          created_at: string
          id: string
          metadata_safe: NonNullable<Json>
          terms_version: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          accepted_at?: string
          context?: string
          created_at?: string
          id?: string
          metadata_safe?: NonNullable<Json>
          terms_version: string
          user_id: string
        }
        Update: {
          accepted_at?: string
          context?: string
          created_at?: string
          id?: string
          metadata_safe?: NonNullable<Json>
          terms_version?: string
          user_id?: string
        }
        Relationships: []
      }
      time_audit_logs: {
        Row: {
          action: string
          created_at: string
          id: string
          new_state: Json | null
          previous_state: Json | null
          reason: string | null
          resource_key: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          action: string
          created_at?: string
          id?: string
          new_state?: Json | null
          previous_state?: Json | null
          reason?: string | null
          resource_key?: string | null
          user_id?: string | null
        }
        Update: {
          action?: string
          created_at?: string
          id?: string
          new_state?: Json | null
          previous_state?: Json | null
          reason?: string | null
          resource_key?: string | null
          user_id?: string | null
        }
        Relationships: []
      }
      tool_playbooks: {
        Row: {
          created_at: string
          description: string
          failure_modes: NonNullable<Json>
          how_to_use: string
          id: string
          implementation_ref: string
          inputs: NonNullable<Json>
          min_level: string
          name: string
          outputs: NonNullable<Json>
          slug: string
          updated_at: string
          when_to_use: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description?: string
          failure_modes?: NonNullable<Json>
          how_to_use?: string
          id?: string
          implementation_ref?: string
          inputs?: NonNullable<Json>
          min_level?: string
          name: string
          outputs?: NonNullable<Json>
          slug: string
          updated_at?: string
          when_to_use?: string
        }
        Update: {
          created_at?: string
          description?: string
          failure_modes?: NonNullable<Json>
          how_to_use?: string
          id?: string
          implementation_ref?: string
          inputs?: NonNullable<Json>
          min_level?: string
          name?: string
          outputs?: NonNullable<Json>
          slug?: string
          updated_at?: string
          when_to_use?: string
        }
        Relationships: []
      }
      transactions: {
        Row: {
          amount: number
          category: string | null
          created_at: string
          description: string
          external_id: string | null
          id: string
          occurred_at: string
          type: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          category?: string | null
          created_at?: string
          description: string
          external_id?: string | null
          id?: string
          occurred_at?: string
          type: string
          updated_at?: string
          user_id: string
        }
        Update: {
          amount?: number
          category?: string | null
          created_at?: string
          description?: string
          external_id?: string | null
          id?: string
          occurred_at?: string
          type?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      trial_eligibility: {
        Row: {
          created_at: string
          eligible: boolean
          id: string
          reason: string | null
          trial_ends_at: string | null
          trial_started_at: string | null
          trial_used_at: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          eligible?: boolean
          id?: string
          reason?: string | null
          trial_ends_at?: string | null
          trial_started_at?: string | null
          trial_used_at?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          eligible?: boolean
          id?: string
          reason?: string | null
          trial_ends_at?: string | null
          trial_started_at?: string | null
          trial_used_at?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      user_api_keys: {
        Row: {
          created_at: string
          fields: NonNullable<Json>
          id: string
          label: string | null
          last_tested_at: string | null
          project_id: string | null
          provider: string
          status: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          fields?: NonNullable<Json>
          id?: string
          label?: string | null
          last_tested_at?: string | null
          project_id?: string | null
          provider: string
          status?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          fields?: NonNullable<Json>
          id?: string
          label?: string | null
          last_tested_at?: string | null
          project_id?: string | null
          provider?: string
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_api_keys_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "ai_builder_projects"
            referencedColumns: ["id"]
          },
        ]
      }
      user_roles: {
        Row: {
          created_at: string
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
      user_suspensions: {
        Row: {
          by_admin: string | null
          created_at: string
          id: string
          reason: string | null
          suspended: boolean
          user_id: string
        }
        ComputedFields: never
        Insert: {
          by_admin?: string | null
          created_at?: string
          id?: string
          reason?: string | null
          suspended?: boolean
          user_id: string
        }
        Update: {
          by_admin?: string | null
          created_at?: string
          id?: string
          reason?: string | null
          suspended?: boolean
          user_id?: string
        }
        Relationships: []
      }
      wa_config: {
        Row: {
          base_url: string | null
          client_token: string | null
          company_name: string | null
          created_at: string
          id: string
          instance_id: string | null
          is_active: boolean
          last_error: string | null
          last_sync_at: string | null
          provider_type: string
          secret_key: string | null
          sender_number: string | null
          timeout_ms: number | null
          token: string | null
          updated_at: string
          user_id: string
          webhook_token: string | null
          webhook_url: string | null
        }
        ComputedFields: never
        Insert: {
          base_url?: string | null
          client_token?: string | null
          company_name?: string | null
          created_at?: string
          id?: string
          instance_id?: string | null
          is_active?: boolean
          last_error?: string | null
          last_sync_at?: string | null
          provider_type?: string
          secret_key?: string | null
          sender_number?: string | null
          timeout_ms?: number | null
          token?: string | null
          updated_at?: string
          user_id: string
          webhook_token?: string | null
          webhook_url?: string | null
        }
        Update: {
          base_url?: string | null
          client_token?: string | null
          company_name?: string | null
          created_at?: string
          id?: string
          instance_id?: string | null
          is_active?: boolean
          last_error?: string | null
          last_sync_at?: string | null
          provider_type?: string
          secret_key?: string | null
          sender_number?: string | null
          timeout_ms?: number | null
          token?: string | null
          updated_at?: string
          user_id?: string
          webhook_token?: string | null
          webhook_url?: string | null
        }
        Relationships: []
      }
      wa_message_log: {
        Row: {
          attempts: number
          created_at: string
          error: string | null
          http_code: number | null
          id: string
          message: string
          phone: string
          provider: string
          queue_id: string | null
          request_payload: Json | null
          response_payload: Json | null
          sent_at: string
          sent_by: string | null
          status: string
          template_id: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          attempts?: number
          created_at?: string
          error?: string | null
          http_code?: number | null
          id?: string
          message: string
          phone: string
          provider?: string
          queue_id?: string | null
          request_payload?: Json | null
          response_payload?: Json | null
          sent_at?: string
          sent_by?: string | null
          status?: string
          template_id?: string | null
          user_id: string
        }
        Update: {
          attempts?: number
          created_at?: string
          error?: string | null
          http_code?: number | null
          id?: string
          message?: string
          phone?: string
          provider?: string
          queue_id?: string | null
          request_payload?: Json | null
          response_payload?: Json | null
          sent_at?: string
          sent_by?: string | null
          status?: string
          template_id?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "wa_message_log_queue_id_fkey"
            columns: ["queue_id"]
            isOneToOne: false
            referencedRelation: "wa_queue"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "wa_message_log_template_id_fkey"
            columns: ["template_id"]
            isOneToOne: false
            referencedRelation: "wa_templates"
            referencedColumns: ["id"]
          },
        ]
      }
      wa_queue: {
        Row: {
          amount: number | null
          attempts: number
          client_id: string | null
          created_at: string
          customer_name: string
          id: string
          last_error: string | null
          notes: string | null
          phone: string
          priority: number
          product: string | null
          purchase_date: string
          status: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          amount?: number | null
          attempts?: number
          client_id?: string | null
          created_at?: string
          customer_name: string
          id?: string
          last_error?: string | null
          notes?: string | null
          phone: string
          priority?: number
          product?: string | null
          purchase_date?: string
          status?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          amount?: number | null
          attempts?: number
          client_id?: string | null
          created_at?: string
          customer_name?: string
          id?: string
          last_error?: string | null
          notes?: string | null
          phone?: string
          priority?: number
          product?: string | null
          purchase_date?: string
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "wa_queue_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "crm_clients"
            referencedColumns: ["id"]
          },
        ]
      }
      wa_templates: {
        Row: {
          body: string
          category: string
          created_at: string
          id: string
          is_active: boolean
          name: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          body: string
          category?: string
          created_at?: string
          id?: string
          is_active?: boolean
          name: string
          updated_at?: string
          user_id: string
        }
        Update: {
          body?: string
          category?: string
          created_at?: string
          id?: string
          is_active?: boolean
          name?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      workflow_conditions: {
        Row: {
          expression: string
          id: string
          on_false: string
          on_true: string
          step_name: string
          template_id: string
          template_slug: string
        }
        ComputedFields: never
        Insert: {
          expression: string
          id?: string
          on_false?: string
          on_true?: string
          step_name: string
          template_id: string
          template_slug: string
        }
        Update: {
          expression?: string
          id?: string
          on_false?: string
          on_true?: string
          step_name?: string
          template_id?: string
          template_slug?: string
        }
        Relationships: [
          {
            foreignKeyName: "workflow_conditions_template_id_fkey"
            columns: ["template_id"]
            isOneToOne: false
            referencedRelation: "workflow_templates"
            referencedColumns: ["id"]
          },
        ]
      }
      workflow_steps: {
        Row: {
          config: NonNullable<Json>
          depends_on: string[]
          id: string
          kind: string
          name: string
          parallel: boolean
          position: number
          template_id: string
          template_slug: string
        }
        ComputedFields: never
        Insert: {
          config?: NonNullable<Json>
          depends_on?: string[]
          id?: string
          kind: string
          name: string
          parallel?: boolean
          position: number
          template_id: string
          template_slug: string
        }
        Update: {
          config?: NonNullable<Json>
          depends_on?: string[]
          id?: string
          kind?: string
          name?: string
          parallel?: boolean
          position?: number
          template_id?: string
          template_slug?: string
        }
        Relationships: [
          {
            foreignKeyName: "workflow_steps_template_id_fkey"
            columns: ["template_id"]
            isOneToOne: false
            referencedRelation: "workflow_templates"
            referencedColumns: ["id"]
          },
        ]
      }
      workflow_templates: {
        Row: {
          completion_condition: string
          created_at: string
          description: string
          error_policy: NonNullable<Json>
          id: string
          min_level: string
          name: string
          retry_policy: NonNullable<Json>
          slug: string
          timeout_seconds: number
          trigger: NonNullable<Json>
          updated_at: string
          version: number
        }
        ComputedFields: never
        Insert: {
          completion_condition?: string
          created_at?: string
          description?: string
          error_policy?: NonNullable<Json>
          id?: string
          min_level?: string
          name: string
          retry_policy?: NonNullable<Json>
          slug: string
          timeout_seconds?: number
          trigger?: NonNullable<Json>
          updated_at?: string
          version?: number
        }
        Update: {
          completion_condition?: string
          created_at?: string
          description?: string
          error_policy?: NonNullable<Json>
          id?: string
          min_level?: string
          name?: string
          retry_policy?: NonNullable<Json>
          slug?: string
          timeout_seconds?: number
          trigger?: NonNullable<Json>
          updated_at?: string
          version?: number
        }
        Relationships: []
      }
    }
    Views: {
      nexora_vertical_intelligence_score: {
        Row: {
          active: boolean | null
          brain_name: string | null
          knowledge_blocks: number | null
          score: number | null
          vertical: string | null
        }
        ComputedFields: never
        Relationships: []
      }
    }
    Functions: {
      affiliate_balance: { Args: { _affiliate_id: string }; Returns: Json }
      ai_builder_check_rate_limit: {
        Args: {
          _max_requests?: number
          _user_id: string
          _window_seconds?: number
        }
        Returns: undefined
      }
      ai_builder_create_version: {
        Args: {
          _html: string
          _project_id: string
          _prompt: string
          _user_id: string
        }
        Returns: string
      }
      ai_builder_refund_credits: {
        Args: {
          _amount: number
          _description: string
          _project_id: string
          _user_id: string
        }
        Returns: undefined
      }
      ai_builder_reserve_credits: {
        Args: {
          _amount: number
          _description: string
          _project_id: string
          _user_id: string
        }
        Returns: undefined
      }
      ai_builder_set_active_version: {
        Args: { _project_id: string; _user_id: string; _version_id: string }
        Returns: undefined
      }
      assistant_accept_webhook: {
        Args: {
          _endpoint: string
          _hash: string
          _key: string
          _payload: string
          _revision: string
        }
        Returns: Json
      }
      assistant_claim_due_automations: {
        Args: { _limit?: number }
        Returns: {
          action_kind: string
          action_payload: NonNullable<Json>
          automation_kind: string
          created_at: string
          description: string | null
          id: string
          idempotency_key: string | null
          last_error: string | null
          last_run_at: string | null
          last_run_status: string | null
          locked_until: string | null
          max_attempts: number
          name: string
          next_run_at: string | null
          processing_status: string
          required_level: string
          retry_count: number
          retry_delay_minutes: number
          run_at: string | null
          run_time: string
          schedule_kind: string
          status: string
          study_plan_id: string | null
          timezone: string
          trigger_type: string
          updated_at: string
          user_id: string
          weekday: number | null
          workflow_def: NonNullable<Json>
        }[]
        SetofOptions: {
          from: "*"
          to: "assistant_automations"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      assistant_claim_webhook: {
        Args: { _endpoint: string }
        Returns: {
          body_hash: string
          completed_at: string | null
          endpoint_id: string
          event_key: string
          id: string
          payload_ciphertext: string | null
          received_at: string
          result_code: string | null
          revision: string
          started_at: string | null
          status: string
          user_id: string
        }[]
        SetofOptions: {
          from: "*"
          to: "assistant_webhook_events"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      assistant_configure_webhook: {
        Args: {
          _automation: string
          _bindings: Json
          _ciphertext: string
          _user: string
          _version: string
        }
        Returns: string
      }
      assistant_effective_level: { Args: { _user_id: string }; Returns: string }
      assistant_webhook_config: { Args: { _automation: string }; Returns: Json }
      credit_admin_adjust: {
        Args: {
          _admin_id: string
          _delta: number
          _metadata?: Json
          _reason: string
          _user_id: string
        }
        Returns: Json
      }
      credit_confirm: {
        Args: {
          _actual_cost?: number
          _ai_reference?: string
          _operation_id: string
        }
        Returns: Json
      }
      credit_expire_reservations: {
        Args: { _older_than_minutes?: number }
        Returns: number
      }
      credit_grant_purchase: {
        Args: {
          _amount: number
          _description?: string
          _external_ref: string
          _metadata?: Json
          _user_id: string
        }
        Returns: Json
      }
      credit_now_brt: { Args: Record<PropertyKey, never>; Returns: string }
      credit_reconcile: { Args: { _user_id?: string }; Returns: Json }
      credit_release: {
        Args: { _amount?: number; _operation_id: string; _reason?: string }
        Returns: Json
      }
      credit_reserve: {
        Args: {
          _ai_reference?: string
          _code: string
          _correlation_id?: string
          _idempotency_key: string
          _metadata?: Json
          _project_id?: string
          _user_id: string
        }
        Returns: Json
      }
      credit_wallet_ensure: {
        Args: { _user_id: string }
        Returns: {
          bonus_balance: number
          daily_balance: number
          daily_reset_at: string
          free_cycle_key: string | null
          paid_cycle_key: string | null
          reserved_balance: number
          updated_at: string
          user_id: string
        }
        SetofOptions: {
          from: "*"
          to: "nexora_credits"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      credit_wallet_sync: {
        Args: { _user_id: string }
        Returns: {
          bonus_balance: number
          daily_balance: number
          daily_reset_at: string
          free_cycle_key: string | null
          paid_cycle_key: string | null
          reserved_balance: number
          updated_at: string
          user_id: string
        }
        SetofOptions: {
          from: "*"
          to: "nexora_credits"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      current_affiliate_id: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      domain_catalog_public: {
        Args: { _currency?: string }
        Returns: {
          available: boolean
          category: string
          country_code: string
          currency: string
          featured_tld: boolean
          maximum_registration_years: number
          minimum_registration_years: number
          note: string
          priority: string
          pro_registration_price: number
          pro_renewal_price: number
          promotion_active: boolean
          promotional_price: number
          provider: string
          registration_price: number
          renewal_price: number
          requires_document: boolean
          supports_registration: boolean
          supports_transfer: boolean
          tld: string
        }[]
      }
      ensure_account_identity: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      expire_due_trials: { Args: Record<PropertyKey, never>; Returns: number }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      increment_project_spec_version: {
        Args: { p_project_id: string; p_tenant_id: string }
        Returns: number
      }
      is_affiliate_owner: { Args: { _user_id: string }; Returns: boolean }
      is_org_member: {
        Args: { _org_id: string; _user_id: string }
        Returns: boolean
      }
      is_owner: { Args: { _user_id: string }; Returns: boolean }
      is_saas_user_member: {
        Args: { _org_id: string; _saas_user_id: string }
        Returns: boolean
      }
      is_team_member: {
        Args: { _team_id: string; _user_id: string }
        Returns: boolean
      }
      is_tenant_admin: {
        Args: { _tenant_id: string; _user_id: string }
        Returns: boolean
      }
      is_tenant_member: {
        Args: { _org_id: string; _user_id: string }
        Returns: boolean
      }
      log_billing_event: {
        Args: {
          _event: string
          _metadata: Json
          _plan_after: string
          _plan_before: string
          _trial_status: string
          _user_id: string
        }
        Returns: undefined
      }
      log_security_audit: {
        Args: {
          _actor: string
          _details: Json
          _event: string
          _ip_masked: string
          _outcome: string
          _resource: string
          _resource_id: string
          _severity: string
        }
        Returns: undefined
      }
      log_security_event: {
        Args: {
          _actor: string
          _event: string
          _metadata: Json
          _severity: string
          _target: string
        }
        Returns: undefined
      }
      nexora_activate_trial: {
        Args: { _days?: number; _subscription_id: string; _user_id: string }
        Returns: Json
      }
      nexora_admin_adjust: {
        Args: {
          _admin_id: string
          _bonus_delta: number
          _daily_delta: number
          _note: string
          _reason: string
          _user_id: string
        }
        Returns: {
          bonus_balance: number
          daily_balance: number
          daily_reset_at: string
          free_cycle_key: string | null
          paid_cycle_key: string | null
          reserved_balance: number
          updated_at: string
          user_id: string
        }
        SetofOptions: {
          from: "*"
          to: "nexora_credits"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      nexora_admin_set_balance: {
        Args: {
          _admin_id: string
          _bonus: number
          _daily: number
          _note: string
          _reason: string
          _user_id: string
        }
        Returns: {
          bonus_balance: number
          daily_balance: number
          daily_reset_at: string
          free_cycle_key: string | null
          paid_cycle_key: string | null
          reserved_balance: number
          updated_at: string
          user_id: string
        }
        SetofOptions: {
          from: "*"
          to: "nexora_credits"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      nexora_apply_application_migration: {
        Args: { _schema: string; _sql: string }
        Returns: Json
      }
      nexora_can_access_project: {
        Args: { _project_id: string; _user_id: string }
        Returns: boolean
      }
      nexora_claim_execution_job: {
        Args: { _lease_seconds?: number; _worker_id: string }
        Returns: {
          application_id: string
          attempt: number
          contract: NonNullable<Json>
          created_at: string
          execution_id: string
          files: NonNullable<Json>
          finished_at: string | null
          id: string
          lease_until: string | null
          project_id: string
          result: Json | null
          started_at: string | null
          status: string
          trace_id: string
          updated_at: string
          user_id: string | null
          worker_id: string | null
        }[]
        SetofOptions: {
          from: "*"
          to: "application_execution_jobs"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      nexora_consume_credits: {
        Args: {
          _amount: number
          _description: string
          _kind: string
          _project_id: string
          _user_id: string
        }
        Returns: {
          bonus_balance: number
          daily_balance: number
          daily_reset_at: string
          free_cycle_key: string | null
          paid_cycle_key: string | null
          reserved_balance: number
          updated_at: string
          user_id: string
        }
        SetofOptions: {
          from: "*"
          to: "nexora_credits"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      nexora_creative_claim_jobs: {
        Args: { _limit: number }
        Returns: {
          asset_path: string | null
          attempts: number
          audio_url: string | null
          claimed_at: string | null
          claimed_by: string | null
          cost: number
          created_at: string
          error: string | null
          finished_at: string | null
          id: string
          input: NonNullable<Json>
          lock_token: string | null
          locked_until: string | null
          media_type: string | null
          poll_count: number
          progress: number
          provider: string | null
          provider_job_id: string | null
          result: Json | null
          retry_after: string | null
          segment_index: number
          segment_total: number
          segment_urls: NonNullable<Json>
          spec: Json | null
          started_at: string | null
          state: string
          status: string
          unlimited: boolean
          updated_at: string
          user_id: string
          video_url: string | null
        }[]
        SetofOptions: {
          from: "*"
          to: "nexora_creative_jobs"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      nexora_describe_application_schema: {
        Args: { _schema: string }
        Returns: Json
      }
      nexora_design_top: {
        Args: { _category: string; _limit?: number; _niche?: string }
        Returns: {
          animation_class: string | null
          category: string
          created_at: string
          css: string | null
          description: string | null
          html: string
          id: string
          name: string
          niche: string | null
          preview_image_url: string | null
          priority: number
          ranking_score: number | null
          score_conversion: number
          score_design: number
          score_performance: number
          score_responsive: number
          score_usability: number
          slug: string
          status: string
          tags: string[]
          updated_at: string
          usage_count: number
          variant: string | null
        }[]
        SetofOptions: {
          from: "*"
          to: "nexora_design_components"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      nexora_effective_plan: { Args: { _user_id: string }; Returns: string }
      nexora_ensure_daily: {
        Args: { _user_id: string }
        Returns: {
          bonus_balance: number
          daily_balance: number
          daily_reset_at: string
          free_cycle_key: string | null
          paid_cycle_key: string | null
          reserved_balance: number
          updated_at: string
          user_id: string
        }
        SetofOptions: {
          from: "*"
          to: "nexora_credits"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      nexora_finish_execution_job: {
        Args: {
          _execution_id: string
          _result: Json
          _status: string
          _worker_id: string
        }
        Returns: boolean
      }
      nexora_grant_bonus: {
        Args: { _amount: number; _description: string; _user_id: string }
        Returns: {
          bonus_balance: number
          daily_balance: number
          daily_reset_at: string
          free_cycle_key: string | null
          paid_cycle_key: string | null
          reserved_balance: number
          updated_at: string
          user_id: string
        }
        SetofOptions: {
          from: "*"
          to: "nexora_credits"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      nexora_heartbeat_execution_job: {
        Args: {
          _execution_id: string
          _lease_seconds?: number
          _status: string
          _worker_id: string
        }
        Returns: boolean
      }
      nexora_is_unlimited: { Args: { _user_id: string }; Returns: boolean }
      nexora_lookup_transfer_target: { Args: { _email: string }; Returns: Json }
      nexora_next_code_build_version: {
        Args: { _project_id: string }
        Returns: number
      }
      nexora_next_reset: { Args: Record<PropertyKey, never>; Returns: string }
      nexora_rate_limit_hit: {
        Args: {
          _bucket: string
          _max?: number
          _subject: string
          _window_seconds?: number
        }
        Returns: Json
      }
      nexora_resource_reset: {
        Args: { _new_limit: number; _resource_key: string; _user_id: string }
        Returns: Json
      }
      nexora_transfer_project: {
        Args: { _actor: string; _project_id: string; _to_email: string }
        Returns: Json
      }
      nx_app_ai_finish: {
        Args: { p_error: string; p_job: string; p_ok: boolean; p_path: string }
        Returns: undefined
      }
      nx_app_ai_reserve: {
        Args: {
          p_cost: number
          p_ip: string
          p_project: string
          p_prompt: string
          p_user: string
        }
        Returns: Json
      }
      nx_app_coupon_check: {
        Args: { _app: string; _code: string }
        Returns: {
          code: string
          kind: string
          value: number
        }[]
      }
      nx_app_is_staff: { Args: { _app: string }; Returns: boolean }
      nx_app_shipping_quote: {
        Args: { _method: string; _subtotal: number; _uf: string }
        Returns: number
      }
      nx_app_stock_public: {
        Args: { _app_id: string }
        Returns: {
          item_name: string
          qty: number
        }[]
      }
      nx_app_user_id_by_email: { Args: { _email: string }; Returns: string }
      nx_app_user_state_write: {
        Args: {
          p_key: string
          p_mutation: string
          p_project: string
          p_user: string
          p_value: Json
        }
        Returns: undefined
      }
      nx_cpf_valid: { Args: { _cpf: string }; Returns: boolean }
      nx_exec_saas_migration: {
        Args: {
          _migration_hash: string
          _organization_id: string
          _project_id: string
          _statements: string[]
          _table_prefix: string
          _version: number
        }
        Returns: Json
      }
      nx_rollback_saas_migration: {
        Args: { _project_id: string; _version: number }
        Returns: Json
      }
      nx_saas_install_business: {
        Args: { _bindings: Json; _project: string; _tables: Json }
        Returns: undefined
      }
      nx_ws_can_admin: {
        Args: { _user_id: string; _workspace_id: string }
        Returns: boolean
      }
      nx_ws_can_write: {
        Args: { _user_id: string; _workspace_id: string }
        Returns: boolean
      }
      nx_ws_is_member: {
        Args: { _user_id: string; _workspace_id: string }
        Returns: boolean
      }
      nx_ws_role_of: {
        Args: { _user_id: string; _workspace_id: string }
        Returns: Database["public"]["Enums"]["nx_ws_role"]
      }
      orbita_is_admin: {
        Args: { _organization_id: string; _user_id: string }
        Returns: boolean
      }
      orbita_is_member: {
        Args: { _organization_id: string; _user_id: string }
        Returns: boolean
      }
      owner_check_rate_limit: {
        Args: {
          _actor_id: string
          _bucket: string
          _max?: number
          _window_seconds?: number
        }
        Returns: undefined
      }
      published_site_image_exists: { Args: { _path: string }; Returns: boolean }
      record_learning_pattern: {
        Args: {
          _category: string
          _example: Json
          _kind: string
          _pattern: string
          _success: boolean
        }
        Returns: undefined
      }
      saas_seed_default_roles: { Args: { _org_id: string }; Returns: undefined }
      signup_ip_commit: {
        Args: { _claim: string; _user_id: string }
        Returns: Json
      }
      signup_ip_count: { Args: { _ip_hash: string }; Returns: number }
      signup_ip_enforce: {
        Args: {
          _device_hash?: string
          _ip_hash: string
          _request_id?: string
          _route: string
          _user_id: string
        }
        Returns: Json
      }
      signup_ip_release: {
        Args: { _claim: string; _reason?: string }
        Returns: undefined
      }
      signup_ip_reserve: {
        Args: {
          _device_hash?: string
          _ip_hash: string
          _request_id?: string
          _route: string
          _ttl_seconds?: number
        }
        Returns: Json
      }
      start_pro_trial: {
        Args: { _user_id: string }
        Returns: {
          assistant_level: string
          avatar_url: string | null
          created_at: string
          display_name: string | null
          experience_style: string
          full_name: string | null
          has_seen_trial_offer: boolean
          id: string
          last_seen_at: string | null
          nexora_personality: string
          onboarding_completed: boolean
          onboarding_step: number
          onboarding_version: number
          plan: string
          plan_source: string
          preferred_language: string
          primary_goals: string[]
          pro_bonus_granted_at: string | null
          role_context: string | null
          subscription_status: string
          team_size: string | null
          timezone: string | null
          trial_ends_at: string | null
          trial_started_at: string | null
          trial_status: string
          trial_used: boolean
          updated_at: string
          user_type: string | null
        }
        SetofOptions: {
          from: "*"
          to: "profiles"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      sync_billing_state: { Args: { _user_id: string }; Returns: Json }
      user_api_keys_get_masked: { Args: { _id: string }; Returns: Json }
    }
    Enums: {
      affiliate_conversion_status:
        | "SUBMITTED"
        | "AI_REVIEW"
        | "PENDING_OWNER_REVIEW"
        | "APPROVED"
        | "REJECTED"
        | "DUPLICATE"
        | "FRAUD_REVIEW"
        | "PAID_OUT"
      app_end_role: "owner" | "admin"
      app_role: "admin" | "user" | "owner" | "admin_affiliate"
      architectural_intent: "application" | "saas" | "website"
      architectural_rule_level:
        | "REQUIRED"
        | "OPTIONAL"
        | "FORBIDDEN"
        | "ALLOWED"
      crm_client_status:
        | "lead"
        | "negociacao"
        | "projeto_iniciado"
        | "cliente_ativo"
        | "finalizado"
      crm_payment_status: "pago" | "parcial" | "pendente" | "atrasado"
      crm_project_status:
        | "planejamento"
        | "em_andamento"
        | "aguardando_cliente"
        | "concluido"
        | "cancelado"
      nx_ws_role: "owner" | "admin" | "editor" | "member" | "viewer"
      orbita_role: "owner" | "admin" | "manager" | "sales" | "member"
      orbita_status: "active" | "inactive" | "archived" | "deleted"
      orbita_task_status: "backlog" | "todo" | "in_progress" | "review" | "done"
      orbita_ticket_status:
        | "open"
        | "in_progress"
        | "waiting"
        | "resolved"
        | "closed"
      payout_status: "REQUESTED" | "PROCESSING" | "PAID" | "REJECTED"
      task_priority: "low" | "medium" | "high"
      task_status: "pending" | "in_progress" | "completed"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      affiliate_conversion_status: [
        "SUBMITTED",
        "AI_REVIEW",
        "PENDING_OWNER_REVIEW",
        "APPROVED",
        "REJECTED",
        "DUPLICATE",
        "FRAUD_REVIEW",
        "PAID_OUT",
      ],
      app_end_role: ["owner", "admin"],
      app_role: ["admin", "user", "owner", "admin_affiliate"],
      architectural_intent: ["application", "saas", "website"],
      architectural_rule_level: [
        "REQUIRED",
        "OPTIONAL",
        "FORBIDDEN",
        "ALLOWED",
      ],
      crm_client_status: [
        "lead",
        "negociacao",
        "projeto_iniciado",
        "cliente_ativo",
        "finalizado",
      ],
      crm_payment_status: ["pago", "parcial", "pendente", "atrasado"],
      crm_project_status: [
        "planejamento",
        "em_andamento",
        "aguardando_cliente",
        "concluido",
        "cancelado",
      ],
      nx_ws_role: ["owner", "admin", "editor", "member", "viewer"],
      orbita_role: ["owner", "admin", "manager", "sales", "member"],
      orbita_status: ["active", "inactive", "archived", "deleted"],
      orbita_task_status: ["backlog", "todo", "in_progress", "review", "done"],
      orbita_ticket_status: [
        "open",
        "in_progress",
        "waiting",
        "resolved",
        "closed",
      ],
      payout_status: ["REQUESTED", "PROCESSING", "PAID", "REJECTED"],
      task_priority: ["low", "medium", "high"],
      task_status: ["pending", "in_progress", "completed"],
    },
  },
} as const
