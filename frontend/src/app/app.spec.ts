import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';

import { App } from './app';
import { appConfig } from './app.config';

describe('App', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [App],
      providers: [provideRouter([])],
    }).compileComponents();
  });

  it('should create the app', () => {
    const fixture = TestBed.createComponent(App);
    expect(fixture.componentInstance).toBeTruthy();
  });
});

describe('Frontend routes', () => {
  const interviewUrl = 'http://127.0.0.1:8000/interview';
  let http: HttpTestingController;
  let router: Router;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [...appConfig.providers, provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpTestingController);
    router = TestBed.inject(Router);
  });

  afterEach(() => http.verify());

  it('redirects unknown routes to the landing page and exposes working demo and upload links', async () => {
    const harness = await RouterTestingHarness.create('/unknown');
    const page = harness.routeNativeElement!;
    expect(router.url).toBe('/');
    expect(page.querySelector('a[href="/#features"]')).not.toBeNull();
    expect(page.querySelector('a[href="/#workflow"]')).not.toBeNull();
    expect(page.querySelector('#features')).not.toBeNull();
    expect(page.querySelector('#workflow')).not.toBeNull();

    page.querySelector<HTMLAnchorElement>('main a[href="/interview/demo"]')!.click();
    await vi.waitFor(() => expect(router.url).toBe('/interview/demo'));
    harness.detectChanges();
    expect(harness.routeNativeElement?.textContent).toContain('Sample score');

    harness.routeNativeElement!.querySelector<HTMLAnchorElement>('.navbar__brand')!.click();
    await vi.waitFor(() => expect(router.url).toBe('/'));
    harness.detectChanges();
    harness.routeNativeElement!.querySelector<HTMLAnchorElement>('main a[href="/upload"]')!.click();
    await vi.waitFor(() => expect(router.url).toBe('/upload'));
  });

  it('keeps the user in an active interview until they confirm leaving', async () => {
    const harness = await RouterTestingHarness.create('/interview/1');
    http.expectOne(interviewUrl + '/session/1').flush({
      data: {
        session_id: 1,
        status: 'started',
        candidate: { id: 7, name: 'Taylor', role: 'Engineer' },
        current_question_index: 0,
        questions: [{ question_id: 42, question: 'Explain signals.', skill: 'Angular', difficulty: 'easy' }],
        answers: [],
      },
    });
    harness.detectChanges();
    const page = harness.routeNativeElement!;
    const history = page.querySelectorAll<HTMLButtonElement>('.navbar__actions button')[1];

    async function openConfirmation(): Promise<void> {
      history.click();
      await vi.waitFor(() => {
        harness.detectChanges();
        expect(page.querySelector('app-confirmation-modal')).not.toBeNull();
      });
    }

    await openConfirmation();
    page.querySelector<HTMLButtonElement>('app-confirmation-modal .btn-secondary')!.click();
    await vi.waitFor(() => expect(router.currentNavigation()).toBeNull());
    expect(router.url).toBe('/interview/1');
    http.expectNone(interviewUrl + '/sessions');

    await openConfirmation();
    page.querySelector<HTMLButtonElement>('app-confirmation-modal .btn-primary')!.click();
    await vi.waitFor(() => expect(router.url).toBe('/history'));
    http.expectOne(interviewUrl + '/sessions').flush({ data: [] });
  });

  it('shows loading and retry states and renders continue and review links in history', async () => {
    const harness = await RouterTestingHarness.create('/history');
    const page = harness.routeNativeElement!;
    expect(page.textContent).toContain('Loading your sessions');
    http.expectOne(interviewUrl + '/sessions').flush(null, {
      status: 503,
      statusText: 'Unavailable',
    });
    harness.detectChanges();
    expect(page.querySelector('[role="alert"]')?.textContent).toContain('Try again');

    page.querySelector<HTMLButtonElement>('[role="alert"] button')!.click();
    const base = { started_at: null, total_questions: 2, answered_questions: 1, progress: 50 };
    http.expectOne(interviewUrl + '/sessions').flush({
      data: [
        { ...base, session_id: 1, status: 'started', can_resume: true, candidate: { name: 'Taylor', role: 'Engineer' } },
        { ...base, session_id: 2, status: 'COMPLETED', can_resume: false, candidate: { name: 'Morgan', role: 'Developer' } },
        { ...base, session_id: 3, status: 'started', can_resume: false, candidate: { name: '', role: '' } },
      ],
    });
    harness.detectChanges();
    expect(page.querySelector('a[href="/interview/1"]')?.textContent).toContain('Continue');
    expect(page.querySelector('a[href="/interview/2"]')?.textContent).toContain('Review');
    expect(page.textContent).toContain('Archived');
    expect(page.textContent).toContain('50% complete');
  });
});
