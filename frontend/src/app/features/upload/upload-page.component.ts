import { Component, ElementRef, OnDestroy, computed, inject, signal, viewChild } from '@angular/core';
import { Router } from '@angular/router';
import {
  LucideCheck,
  LucideFileText,
  LucideSparkles,
  LucideUpload,
  LucideX,
} from '@lucide/angular';
import { Subscription, finalize, switchMap } from 'rxjs';

import { UploadService } from '../../core/services/upload.service';
import { NavbarComponent } from '../../layout/navbar/navbar.component';
import { PDF_ACCEPT, UPLOAD_LOADING_MESSAGES, UPLOAD_PAGE_COPY } from './upload-page.data';

const MESSAGE_INTERVAL_MS = 3000;

@Component({
  selector: 'app-upload-page',
  standalone: true,
  imports: [
    NavbarComponent,
    LucideSparkles,
    LucideUpload,
    LucideFileText,
    LucideCheck,
    LucideX,
  ],
  templateUrl: './upload-page.component.html',
  styleUrl: './upload-page.component.scss',
})
export class UploadPageComponent implements OnDestroy {
  private readonly fileInputRef = viewChild<ElementRef<HTMLInputElement>>('fileInput');
  private readonly uploadService = inject(UploadService);

  private readonly router = inject(Router);

  protected readonly copy = UPLOAD_PAGE_COPY;
  protected readonly pdfAccept = PDF_ACCEPT;
  protected readonly loadingMessages = UPLOAD_LOADING_MESSAGES;

  protected readonly selectedFile = signal<File | null>(null);
  protected readonly isDragging = signal(false);
  protected readonly isProcessing = signal(false);
  protected readonly loadingMessageIndex = signal(0);

  protected readonly hasFile = computed(() => this.selectedFile() !== null);
  protected readonly currentLoadingMessage = computed(
    () => this.loadingMessages[this.loadingMessageIndex()],
  );

  private messageIntervalId: ReturnType<typeof setInterval> | null = null;
  private processingRequest?: Subscription;

  ngOnDestroy(): void {
    this.processingRequest?.unsubscribe();
  }

  protected openFilePicker(): void {
    this.fileInputRef()?.nativeElement.click();
  }

  protected onFileSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (file) {
      this.setFile(file);
    }
    input.value = '';
  }

  protected onDragOver(event: DragEvent): void {
    event.preventDefault();
    event.stopPropagation();
    this.isDragging.set(true);
  }

  protected onDragLeave(event: DragEvent): void {
    event.preventDefault();
    event.stopPropagation();
    this.isDragging.set(false);
  }

  protected onDrop(event: DragEvent): void {
    event.preventDefault();
    event.stopPropagation();
    this.isDragging.set(false);

    const file = event.dataTransfer?.files?.[0];
    if (file) {
      this.setFile(file);
    }
  }

  protected removeFile(): void {
    this.processingRequest?.unsubscribe();
    this.selectedFile.set(null);
  }

  protected analyzeResume(): void {
    const file = this.selectedFile();

    if (!file || this.isProcessing()) {
      return;
    }

    this.isProcessing.set(true);

    this.loadingMessageIndex.set(0);

    this.startMessageRotation();

    this.processingRequest = this.uploadService
      .analyzeResume(file)
      .pipe(
        switchMap(({ data }) => this.uploadService.startInterview(data.id)),
        finalize(() => {
          this.isProcessing.set(false);
          this.clearMessageInterval();
        }),
      )
      .subscribe({
        next: ({ data }) => void this.router.navigate(['/interview', data.session_id]),
        error: (error) => console.error('Could not prepare interview from resume', error),
      });
  }

  protected formatFileSize(bytes: number): string {
    if (bytes < 1024) {
      return `${bytes} B`;
    }
    if (bytes < 1024 * 1024) {
      return `${(bytes / 1024).toFixed(1)} KB`;
    }
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  }

  private setFile(file: File): void {
    if (!this.isPdfFile(file)) {
      return;
    }
    this.processingRequest?.unsubscribe();
    this.selectedFile.set(file);
  }

  private isPdfFile(file: File): boolean {
    return file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');
  }

  private startMessageRotation(): void {
    this.clearMessageInterval();
    this.messageIntervalId = setInterval(() => {
      this.loadingMessageIndex.update((index) => (index + 1) % this.loadingMessages.length);
    }, MESSAGE_INTERVAL_MS);
  }

  private clearMessageInterval(): void {
    if (this.messageIntervalId !== null) {
      clearInterval(this.messageIntervalId);
      this.messageIntervalId = null;
    }
  }
}
