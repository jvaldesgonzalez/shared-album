export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export interface Database {
  public: {
    Tables: {
      albums: {
        Row: {
          id: string;
          slug: string;
          title: string;
          description: string | null;
          missions: string[];
          status: "open" | "closed";
          admin_id: string;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          slug?: string;
          title: string;
          description?: string | null;
          missions?: string[];
          status?: "open" | "closed";
          admin_id?: string;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          slug?: string;
          title?: string;
          description?: string | null;
          missions?: string[];
          status?: "open" | "closed";
          admin_id?: string;
          created_at?: string;
          updated_at?: string;
        };
      };
      photos: {
        Row: {
          id: string;
          album_id: string;
          storage_path: string;
          status: "pending" | "approved" | "rejected";
          label: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          album_id: string;
          storage_path: string;
          status?: "pending" | "approved" | "rejected";
          label?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          album_id?: string;
          storage_path?: string;
          status?: "pending" | "approved" | "rejected";
          label?: string | null;
          created_at?: string;
        };
      };
    };
  };
}
