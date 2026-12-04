export type NavbarMode = 'landing' | 'upload' | 'interview' | 'history';

export interface NavbarLink {
  label: string;
  route: string;
  fragment?: string;
}

export interface NavbarAction {
  label: string;
  route: string;
  icon: 'upload' | 'history' | 'arrow-right';
  variant: 'glass' | 'primary';
  /** When true, navigation requires interview leave confirmation. */
  requiresLeaveConfirm?: boolean;
}

export interface NavbarModeConfig {
  centerLinks: NavbarLink[];
  rightActions: NavbarAction[];
}

export const NAVBAR_MODE_CONFIG: Record<NavbarMode, NavbarModeConfig> = {
  landing: {
    centerLinks: [
      { label: 'Features', route: '/', fragment: 'features' },
      { label: 'Workflow', route: '/', fragment: 'workflow' },
      { label: 'History', route: '/history' },
    ],
    rightActions: [
      { label: 'Start Interview', route: '/upload', icon: 'arrow-right', variant: 'primary' },
    ],
  },
  upload: {
    centerLinks: [],
    rightActions: [{ label: 'History', route: '/history', icon: 'history', variant: 'glass' }],
  },
  interview: {
    centerLinks: [],
    rightActions: [
      {
        label: 'Upload',
        route: '/upload',
        icon: 'upload',
        variant: 'glass',
        requiresLeaveConfirm: true,
      },
      {
        label: 'History',
        route: '/history',
        icon: 'history',
        variant: 'glass',
        requiresLeaveConfirm: true,
      },
    ],
  },
  history: {
    centerLinks: [],
    rightActions: [{ label: 'Upload', route: '/upload', icon: 'upload', variant: 'glass' }],
  },
};
