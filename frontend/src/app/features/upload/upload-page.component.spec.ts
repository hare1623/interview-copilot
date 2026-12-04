import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Component } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { Subject } from 'rxjs';

import { UploadService } from '../../core/services/upload.service';
import { UploadPageComponent } from './upload-page.component';

const api = 'http://127.0.0.1:8000';
const analysisUrl = api + '/analyze/resume';
const startUrl = api + '/interview/start/7';

@Component({ template: '' })
class DestinationComponent {}

function selectFile(page: HTMLElement, file: File): void {
  const input = page.querySelector<HTMLInputElement>('input[type="file"]')!;
  Object.defineProperty(input, 'files', { configurable: true, value: [file] });
  input.dispatchEvent(new Event('change'));
}

describe('UploadPageComponent routing', () => {
  let harness: RouterTestingHarness;
  let http: HttpTestingController;
  let router: Router;

  beforeEach(async () => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([
          { path: 'upload', component: UploadPageComponent },
          { path: 'history', component: DestinationComponent },
          { path: 'interview/:sessionId', component: DestinationComponent },
        ]),
        provideHttpClient(),
        provideHttpClientTesting(),
      ],
    });
    http = TestBed.inject(HttpTestingController);
    router = TestBed.inject(Router);
    harness = await RouterTestingHarness.create('/upload');
  });

  afterEach(() => http.verify());

  function analyzeResume() {
    const page = harness.routeNativeElement!;
    selectFile(page, new File(['resume'], 'resume.pdf', { type: 'application/pdf' }));
    harness.detectChanges();
    page.querySelector<HTMLButtonElement>('.btn-primary-lg')!.click();
  }

  it('cancels resume analysis on navigation before any interview is requested', async () => {
    analyzeResume();
    const analysis = http.expectOne(analysisUrl);

    await harness.navigateByUrl('/history', DestinationComponent);

    expect(analysis.cancelled).toBe(true);
    http.expectNone(startUrl);
    expect(router.url).toBe('/history');
  });

  it('cancels an in-flight interview request when the user leaves', async () => {
    analyzeResume();
    http.expectOne(analysisUrl).flush({ data: { id: 7 } });
    const interview = http.expectOne(startUrl);

    await harness.navigateByUrl('/history', DestinationComponent);

    expect(interview.cancelled).toBe(true);
    expect(router.url).toBe('/history');
  });

  it('opens the interview when the user stays on the upload page', async () => {
    analyzeResume();
    http.expectOne(analysisUrl).flush({ data: { id: 7 } });
    http.expectOne(startUrl).flush({ data: { session_id: 42 } });

    await vi.waitFor(() => expect(router.url).toBe('/interview/42'));
  });
});

describe('UploadPageComponent unit tests', () => {
  let fixture: ComponentFixture<UploadPageComponent>;
  let page: HTMLElement;
  let analysis: Subject<{ data: { id: number } }>;
  let interview: Subject<{ data: { session_id: number } }>;
  let analyze: ReturnType<typeof vi.fn>;
  let startInterview: ReturnType<typeof vi.fn>;
  let router: Router;

  beforeEach(() => {
    analysis = new Subject();
    interview = new Subject();
    analyze = vi.fn(() => analysis);
    startInterview = vi.fn(() => interview);
    TestBed.configureTestingModule({
      imports: [UploadPageComponent],
      providers: [
        provideRouter([]),
        { provide: UploadService, useValue: { analyzeResume: analyze, startInterview } },
      ],
    });
    router = TestBed.inject(Router);
    vi.spyOn(router, 'navigate').mockResolvedValue(true);
    fixture = TestBed.createComponent(UploadPageComponent);
    fixture.detectChanges();
    page = fixture.nativeElement;
  });

  function analyzeButton(): HTMLButtonElement {
    return page.querySelector<HTMLButtonElement>('.btn-primary-lg')!;
  }

  function startAnalysis(): void {
    selectFile(page, new File(['resume'], 'resume.pdf', { type: 'application/pdf' }));
    fixture.detectChanges();
    analyzeButton().click();
    fixture.detectChanges();
  }

  it('keeps Analyze disabled for a non-PDF file', () => {
    selectFile(page, new File(['resume'], 'resume.txt', { type: 'text/plain' }));
    fixture.detectChanges();

    expect(analyzeButton().disabled).toBe(true);
    analyzeButton().click();
    expect(analyze).not.toHaveBeenCalled();
  });

  it('opens the file picker from the browse button and clears a removed selection', () => {
    const input = page.querySelector<HTMLInputElement>('input[type="file"]')!;
    const openPicker = vi.spyOn(input, 'click').mockImplementation(() => {});
    page.querySelector<HTMLButtonElement>('.browse-files-btn')!.click();
    expect(openPicker).toHaveBeenCalledOnce();

    selectFile(page, new File([new Uint8Array(1536)], 'resume.PDF'));
    fixture.detectChanges();
    expect(page.textContent).toContain('1.5 KB');
    expect(analyzeButton().disabled).toBe(false);

    page.querySelector<HTMLButtonElement>('[aria-label="Remove file"]')!.click();
    fixture.detectChanges();
    expect(analyzeButton().disabled).toBe(true);
    expect(page.textContent).not.toContain('resume.PDF');
  });

  it('highlights the drop zone and accepts a PDF dropped onto it', () => {
    const dropzone = page.querySelector<HTMLElement>('.dropzone')!;
    dropzone.dispatchEvent(new Event('dragover', { cancelable: true }));
    fixture.detectChanges();
    expect(dropzone.classList.contains('dropzone--active')).toBe(true);
    dropzone.dispatchEvent(new Event('dragleave', { cancelable: true }));
    fixture.detectChanges();
    expect(dropzone.classList.contains('dropzone--active')).toBe(false);

    const drop = new Event('drop', { cancelable: true });
    Object.defineProperty(drop, 'dataTransfer', {
      value: { files: [new File([new Uint8Array(1024 * 1024)], 'dropped.pdf')] },
    });
    dropzone.dispatchEvent(drop);
    fixture.detectChanges();
    expect(drop.defaultPrevented).toBe(true);
    expect(page.textContent).toContain('dropped.pdf');
    expect(page.textContent).toContain('1.0 MB');
    expect(analyzeButton().disabled).toBe(false);
  });

  it.each(['analysis', 'interview start'])('exits the loading state and allows retry after %s fails', (stage) => {
    const logError = vi.spyOn(console, 'error').mockImplementation(() => {});
    try {
      startAnalysis();
      expect(page.querySelector('[aria-busy="true"]')).not.toBeNull();

      if (stage === 'interview start') {
        analysis.next({ data: { id: 7 } });
        interview.error(new Error('Interview unavailable'));
        expect(startInterview).toHaveBeenCalledWith(7);
      } else {
        analysis.error(new Error('Analysis unavailable'));
        expect(startInterview).not.toHaveBeenCalled();
      }
      fixture.detectChanges();

      expect(page.querySelector('[aria-busy="true"]')).toBeNull();
      expect(analyzeButton().disabled).toBe(false);
      expect(router.navigate).not.toHaveBeenCalled();

      analysis = new Subject();
      analyzeButton().click();
      fixture.detectChanges();
      expect(analyze).toHaveBeenCalledTimes(2);
      expect(page.querySelector('[aria-busy="true"]')).not.toBeNull();
    } finally {
      logError.mockRestore();
    }
  });

  it('clears the loading timer and ignores late results when destroyed', () => {
    vi.useFakeTimers();
    try {
      const timerCount = vi.getTimerCount();
      startAnalysis();
      expect(vi.getTimerCount()).toBe(timerCount + 1);
      vi.advanceTimersByTime(3000);
      fixture.detectChanges();
      expect(page.querySelector('.processing-message')?.textContent).toContain('Extracting skills');

      analysis.next({ data: { id: 7 } });
      expect(startInterview).toHaveBeenCalledWith(7);
      fixture.destroy();
      expect(vi.getTimerCount()).toBe(timerCount);

      interview.next({ data: { session_id: 42 } });
      expect(router.navigate).not.toHaveBeenCalled();
    } finally {
      vi.useRealTimers();
    }
  });
});
