export const UPLOAD_PAGE_COPY = {
  badge: 'AI Resume Intelligence',
  heading: 'Upload Your Resume',
  subheading:
    'Generate adaptive technical interview sessions powered by semantic AI evaluation.',
  dropzoneTitle: 'Drag and drop your resume here',
  dropzoneSubtext: 'or browse files from your computer',
  browseLabel: 'Browse files',
  formatsHint: 'Supported format: PDF',
  analyzeCta: 'Analyze Resume',
} as const;

export const UPLOAD_LOADING_MESSAGES = [
  'Analyzing technical experience...',
  'Extracting skills...',
  'Building interview profile...',
  'Preparing semantic retrieval...',
] as const;

export const PDF_ACCEPT = '.pdf,application/pdf';
