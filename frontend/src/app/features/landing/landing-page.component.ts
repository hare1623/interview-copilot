import { ViewportScroller } from '@angular/common';
import { Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { NavbarComponent } from '../../layout/navbar/navbar.component';
import {
  LucideBarChart3,
  LucideBrain,
  LucideCheck,
  LucideDatabase,
  LucideFileSearch,
  LucideFileText,
  LucideFileUp,
  LucideGitBranch,
  LucideHistory,
  LucideMessageSquare,
  LucideMic,
  LucidePlay,
  LucideSparkles,
  LucideTrendingUp,
  LucideUpload,
  LucideZap,
} from '@lucide/angular';

import { APP_NAME } from '../../core/constants';
import {
  LANDING_EVALUATION,
  LANDING_FEATURES,
  LANDING_FOOTER_LINKS,
  LANDING_HERO,
  LANDING_STATS,
  LANDING_TAGLINE,
  LANDING_WORKFLOW,
} from './landing-page.data';

@Component({
  selector: 'app-landing-page',
  standalone: true,
  imports: [
    RouterLink,
    NavbarComponent,
    LucideSparkles,
    LucideUpload,
    LucideHistory,
    LucidePlay,
    LucideDatabase,
    LucideBrain,
    LucideTrendingUp,
    LucideFileSearch,
    LucideGitBranch,
    LucideZap,
    LucideFileUp,
    LucideMessageSquare,
    LucideMic,
    LucideBarChart3,
    LucideCheck,
    LucideFileText,
  ],
  templateUrl: './landing-page.component.html',
  styleUrl: './landing-page.component.scss',
})
export class LandingPageComponent {
  constructor() {
    inject(ViewportScroller).setOffset([0, 64]);
  }

  protected readonly appName = APP_NAME;
  protected readonly tagline = LANDING_TAGLINE;
  protected readonly hero = LANDING_HERO;
  protected readonly stats = LANDING_STATS;
  protected readonly features = LANDING_FEATURES;
  protected readonly workflow = LANDING_WORKFLOW;
  protected readonly evaluation = LANDING_EVALUATION;
  protected readonly footerLinks = LANDING_FOOTER_LINKS;

  protected readonly currentYear = new Date().getFullYear();
}
