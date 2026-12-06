import type { ContentChannel } from '../../types/submission';

export const CHANNEL_OPTIONS: { value: ContentChannel; label: string }[] = [
  { value: 'website', label: 'Website / Landing Page' },
  { value: 'social_media', label: 'Social Media' },
  { value: 'press_release', label: 'Press Release' },
  { value: 'email_newsletter', label: 'Email Newsletter' },
  { value: 'print_collateral', label: 'Print Collateral / Leaflet' },
  { value: 'advertising', label: 'Advertising / Paid Media' },
  { value: 'product_packaging', label: 'Packaging & Labels' },
  { value: 'internal_document', label: 'Internal Governance Doc' },
  { value: 'other', label: 'Other Channel' },
];

export const ALLOWED_SUBMISSION_EXTENSIONS = [
  '.pdf',
  '.docx',
  '.txt',
  '.md',
  '.png',
  '.jpg',
  '.jpeg',
  '.webp',
];
