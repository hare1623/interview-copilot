import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter, Router } from '@angular/router';
import { BehaviorSubject } from 'rxjs';

import { SavedInterviewAnswer } from '../../core/models';
import { InterviewPageComponent } from './interview-page.component';

const api = 'http://127.0.0.1:8000/interview';
const question = { question_id: 11, question: 'Explain signals.', skill: 'Angular', difficulty: 'medium' };

describe('InterviewPageComponent', () => {
  let fixture: ComponentFixture<InterviewPageComponent>;
  let http: HttpTestingController;
  let params: BehaviorSubject<ReturnType<typeof convertToParamMap>>;

  beforeEach(() => {
    params = new BehaviorSubject(convertToParamMap({ sessionId: '1' }));
    TestBed.configureTestingModule({
      imports: [InterviewPageComponent],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: ActivatedRoute, useValue: { paramMap: params } },
      ],
    });
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(InterviewPageComponent);
  });

  afterEach(() => http.verify());

  function loadSession(
    status: string,
    questions = [question],
    index = 0,
    answers: SavedInterviewAnswer[] = [],
  ): void {
    fixture.detectChanges();
    http.expectOne(api + '/session/1').flush({
      data: {
        session_id: 1,
        status,
        candidate: { id: 2, name: 'Taylor', role: 'Engineer' },
        current_question_index: index,
        questions,
        answers,
      },
    });
    fixture.detectChanges();
  }

  function button(label: string): HTMLButtonElement {
    const host: HTMLElement = fixture.nativeElement;
    const match = Array.from(host.querySelectorAll('button')).find(
      (candidate) => candidate.textContent.trim() === label,
    );
    if (!match) {
      throw new Error('Missing button ' + label);
    }
    return match;
  }

  function enterAnswer(): HTMLTextAreaElement {
    const editor: HTMLTextAreaElement = fixture.nativeElement.querySelector('textarea');
    editor.value = 'Signals are reactive values that track reads.';
    editor.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    return editor;
  }

  it('locks editing and navigation until evaluation returns for the submitted answer', async () => {
    loadSession('started', [question, { ...question, question_id: 12, question: 'Second question' }]);
    const editor = enterAnswer();
    button('Evaluate').click();
    fixture.detectChanges();
    expect(editor.readOnly).toBe(true);
    expect(button('Next').disabled).toBe(true);

    http.expectOne(api + '/answer').flush({ success: true });
    const evaluation = await vi.waitFor(() => http.expectOne(api + '/evaluate'));
    expect(evaluation.request.body.question_id).toBe(question.question_id);
    evaluation.flush({ data: { score: 8, strengths: ['Clear answer'] } });
    await fixture.whenStable();
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Clear answer');

    await vi.waitFor(() => {
      fixture.detectChanges();
      expect(button('Next').disabled).toBe(false);
    });
    button('Next').click();
    const progress = await vi.waitFor(() => http.expectOne(api + '/progress'));
    progress.flush({ success: true });
    await fixture.whenStable();
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Second question');
    expect(fixture.nativeElement.textContent).not.toContain('Clear answer');
  });

  it('keeps the interview editable after a failed final draft save', async () => {
    loadSession('started');
    const editor = enterAnswer();
    vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    button('Finish').click();
    http.expectOne(api + '/answer').flush({}, { status: 500, statusText: 'Save failed' });
    await fixture.whenStable();
    fixture.detectChanges();
    expect(editor.readOnly).toBe(false);
    expect(fixture.nativeElement.textContent).toContain('Could not finish');
    http.expectNone(api + '/session/1/complete');

    button('Finish').click();
    http.expectOne(api + '/answer').flush({ success: true });
    const completion = await vi.waitFor(() => http.expectOne(api + '/session/1/complete'));
    completion.flush({ success: true });
    await fixture.whenStable();
    fixture.detectChanges();
    expect(editor.readOnly).toBe(true);
  });

  it('reopens completed interviews at the first question and allows changing review pages', async () => {
    loadSession('completed', [question, { ...question, question_id: 12, question: 'Second question' }], 1);
    expect(fixture.nativeElement.textContent).toContain(question.question);
    button('Next').click();
    await fixture.whenStable();
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Second question');
    button('Previous').click();
    await fixture.whenStable();
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain(question.question);
  });

  it('shows a sample question and feedback in the demo without an API request', () => {
    params.next(convertToParamMap({ sessionId: 'demo' }));
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Demo interview');
    expect(fixture.nativeElement.textContent).toContain('Sample score');
    expect(button('Next').disabled).toBe(false);
  });

  it('restores the saved question and its draft when resuming a session', () => {
    const second = { ...question, question_id: 12, question: 'Second question' };
    loadSession('started', [question, second], 1, [{
      id: 8,
      question_id: second.question_id,
      question: second.question,
      answer: 'Saved draft',
      feedback: {},
    }]);

    const editor: HTMLTextAreaElement = fixture.nativeElement.querySelector('textarea');
    expect(fixture.nativeElement.textContent).toContain(second.question);
    expect(editor.value).toBe('Saved draft');
    expect(editor.readOnly).toBe(false);
  });

  it('shows every legacy answer in read-only review without writing progress', async () => {
    loadSession('started', [], 0, [
      { id: 2, question_id: null, question: 'Second legacy question', answer: 'Second answer', feedback: {} },
      { id: 1, question_id: null, question: 'First legacy question', answer: 'First answer', feedback: {} },
    ]);

    const editor: HTMLTextAreaElement = fixture.nativeElement.querySelector('textarea');
    expect(editor.readOnly).toBe(true);
    expect(editor.value).toBe('First answer');

    button('Next').click();
    await fixture.whenStable();
    fixture.detectChanges();
    expect(editor.value).toBe('Second answer');
    http.expectNone(api + '/progress');
  });

  it('shows an error for invalid and unavailable sessions', () => {
    params.next(convertToParamMap({ sessionId: 'invalid' }));
    fixture.detectChanges();
    http.expectNone((request) => request.url.startsWith(api + '/session/'));
    expect(fixture.nativeElement.querySelector('[role="alert"]').textContent).toContain('Could not load');

    params.next(convertToParamMap({ sessionId: '99' }));
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('[role="status"]').textContent).toContain('Loading');
    http.expectOne(api + '/session/99').flush(null, { status: 404, statusText: 'Not found' });
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('[role="alert"]').textContent).toContain('Could not load');
  });

  it('returns a completed interview to history without making a progress request', async () => {
    loadSession('completed');
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    expect(await fixture.componentInstance.canLeaveInterview()).toBe(true);

    button('Back to history').click();
    expect(navigate).toHaveBeenCalledWith(['/history']);
    http.expectNone(api + '/progress');
  });

  it('warns before unloading an unsaved draft and allows retry after autosave fails', async () => {
    vi.useFakeTimers();
    try {
      loadSession('started');
      enterAnswer();
      const unload = new Event('beforeunload', { cancelable: true });
      window.dispatchEvent(unload);
      expect(unload.defaultPrevented).toBe(true);

      await vi.advanceTimersByTimeAsync(500);
      http.expectOne(api + '/answer').flush(null, { status: 503, statusText: 'Unavailable' });
      await vi.advanceTimersByTimeAsync(0);
      fixture.detectChanges();
      expect(fixture.nativeElement.querySelector('[role="alert"]').textContent)
        .toContain('Could not save your answer');

      enterAnswer();
      await vi.advanceTimersByTimeAsync(500);
      http.expectOne(api + '/answer').flush({ success: true });
      await vi.advanceTimersByTimeAsync(0);
      fixture.detectChanges();
      expect(fixture.nativeElement.querySelector('[role="alert"]')).toBeNull();
      const savedUnload = new Event('beforeunload', { cancelable: true });
      window.dispatchEvent(savedUnload);
      expect(savedUnload.defaultPrevented).toBe(false);
    } finally {
      vi.useRealTimers();
    }
  });
});
