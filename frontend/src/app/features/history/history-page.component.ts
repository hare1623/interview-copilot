import { DatePipe } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { LucideArrowRight, LucideHistory, LucideSparkles } from '@lucide/angular';

import { InterviewHistoryItem } from '../../core/models/interview-session.model';
import { UploadService } from '../../core/services/upload.service';
import { NavbarComponent } from '../../layout/navbar/navbar.component';

@Component({
  selector: 'app-history-page',
  standalone: true,
  imports: [DatePipe, RouterLink, NavbarComponent, LucideSparkles, LucideHistory, LucideArrowRight],
  templateUrl: './history-page.component.html',
  styleUrl: './history-page.component.scss',
})
export class HistoryPageComponent implements OnInit {
  private readonly uploadService = inject(UploadService);

  protected readonly sessions = signal<InterviewHistoryItem[]>([]);
  protected readonly isLoading = signal(true);
  protected readonly errorMessage = signal('');

  ngOnInit(): void {
    this.loadSessions();
  }

  protected loadSessions(): void {
    this.isLoading.set(true);
    this.errorMessage.set('');

    this.uploadService.getInterviewSessions().subscribe({
      next: (response) => {
        this.sessions.set(response.data ?? []);
        this.isLoading.set(false);
      },
      error: () => {
        this.errorMessage.set('We couldn’t load your interview sessions. Please try again.');
        this.isLoading.set(false);
      },
    });
  }

  protected isCompleted(session: InterviewHistoryItem): boolean {
    return session.status.toLowerCase() === 'completed';
  }
}
