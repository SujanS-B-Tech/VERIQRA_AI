export type SubmissionStatus = 'pending' | 'processing' | 'completed' | 'failed';

export type SubmissionType = 'direct_text' | 'pdf' | 'docx' | 'txt' | 'image';

export type ContentChannel =
  | 'website'
  | 'social_media'
  | 'press_release'
  | 'email_newsletter'
  | 'print_collateral'
  | 'advertising'
  | 'product_packaging'
  | 'internal_document'
  | 'other';

export type SegmentType =
  | 'heading'
  | 'paragraph'
  | 'list_item'
  | 'table_row'
  | 'disclaimer'
  | 'caption'
  | 'visual_metadata';

export interface ContentSegment {
  id: string;
  submission_id: string;
  segment_index: number;
  page_number?: number | null;
  segment_type: SegmentType;
  segment_text: string;
  word_count: number;
  char_count: number;
}

export interface ContentSubmissionListItem {
  id: string;
  workspace_id: string;
  title: string;
  campaign_name?: string | null;
  channel: ContentChannel;
  submission_type: SubmissionType;
  status: SubmissionStatus;
  original_filename?: string | null;
  file_size_bytes?: number | null;
  mime_type?: string | null;
  sha256_hash?: string | null;
  word_count: number;
  char_count: number;
  page_count: number;
  segments_count: number;
  has_error: boolean;
  submitted_by_id?: string | null;
  submitted_by_name?: string | null;
  created_at: string;
  updated_at: string;
  processed_at?: string | null;
}

export interface ContentSubmissionDetail extends ContentSubmissionListItem {
  raw_text?: string | null;
  extraction_error?: string | null;
  extraction_metadata?: Record<string, unknown> | null;
  processing_duration_ms?: number | null;
  segments: ContentSegment[];
}

export interface ContentSubmissionListResponse {
  items: ContentSubmissionListItem[];
  total: number;
  skip: number;
  limit: number;
  workspace_id: string;
}

export interface CreateTextSubmissionPayload {
  title: string;
  campaign_name?: string;
  channel: ContentChannel;
  raw_text: string;
}

