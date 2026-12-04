import { Component, computed, inject, input } from '@angular/core';
import { Router, RouterLink, RouterLinkActive } from '@angular/router';
import { LucideArrowRight, LucideHistory, LucideSparkles, LucideUpload } from '@lucide/angular';

import { APP_NAME } from '../../core/constants';
import { InterviewSessionService } from '../../core/services/interview-session.service';
import { ConfirmationModalComponent } from '../../shared/components/confirmation-modal/confirmation-modal.component';
import { NAVBAR_MODE_CONFIG, NavbarAction, NavbarMode } from './navbar.types';

@Component({
  selector: 'app-navbar',
  standalone: true,
  imports: [
    RouterLink,
    RouterLinkActive,
    LucideSparkles,
    LucideArrowRight,
    LucideUpload,
    LucideHistory,
    ConfirmationModalComponent,
  ],
  templateUrl: './navbar.component.html',
  styleUrl: './navbar.component.scss',
})
export class NavbarComponent {
  readonly mode = input.required<NavbarMode>();

  private readonly router = inject(Router);
  private readonly sessionService = inject(InterviewSessionService);

  protected readonly appName = APP_NAME;
  protected readonly config = computed(() => NAVBAR_MODE_CONFIG[this.mode()]);
  protected readonly showLeaveModal = this.sessionService.showLeaveModal;

  protected onBrandClick(event: Event): void {
    event.preventDefault();
    void this.router.navigateByUrl('/');
  }

  protected onActionClick(action: NavbarAction, event: Event): void {
    event.preventDefault();
    void this.router.navigateByUrl(action.route);
  }

  protected onModalConfirm(): void {
    this.sessionService.confirmLeave();
  }

  protected onModalCancel(): void {
    this.sessionService.cancelLeave();
  }

}
