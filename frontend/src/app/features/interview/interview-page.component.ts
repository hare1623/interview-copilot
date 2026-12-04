import { Component, DestroyRef, OnDestroy, OnInit, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';
import { LucideArrowRight, LucideSparkles } from '@lucide/angular';
import { catchError, firstValueFrom, map, of, switchMap } from 'rxjs';

import demo from '../../../data/interview-session.json';
import { InterviewLeaveAware } from '../../core/guards/interview-leave.guard';
import {
  InterviewFeedback,
  InterviewQuestion,
  InterviewSessionDetails,
  SavedInterviewAnswer,
} from '../../core/models';
import { EvaluationService } from '../../core/services/evaluation.service';
import { InterviewSessionService } from '../../core/services/interview-session.service';
import { UploadService } from '../../core/services/upload.service';
import { NavbarComponent } from '../../layout/navbar/navbar.component';

@Component({
  selector: 'app-interview-page',
  imports: [NavbarComponent, LucideArrowRight, LucideSparkles],
  templateUrl: './interview-page.component.html',
  styleUrl: './interview-page.component.scss',
})
export class InterviewPageComponent implements OnInit, OnDestroy, InterviewLeaveAware {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);
  private readonly sessionService = inject(InterviewSessionService);
  private readonly evaluationService = inject(EvaluationService);
  private readonly uploadService = inject(UploadService);

  protected readonly sessionId = signal('');
  protected readonly candidate = signal({ id: 0, name: '', role: '' });
  protected readonly questions = signal<InterviewQuestion[]>([]);
  protected readonly currentQuestionIndex = signal(0);
  protected readonly answer = signal('');
  protected readonly readOnly = signal(true);
  protected readonly isDemo = computed(() => this.sessionId() === 'demo');
  protected readonly loading = signal(true);
  protected readonly pendingAction = signal('');
  protected readonly errorMessage = signal('');
  private readonly evaluations = signal<Record<number, InterviewFeedback>>({});
  private readonly persistedAnswers = new Map<number, string>();
  private draftTimer: ReturnType<typeof setTimeout> | undefined;
  private draftWrite: Promise<void> | undefined;

  protected readonly currentQuestion = computed(
    () => this.questions()[this.currentQuestionIndex()],
  );
  protected readonly currentEvaluation = computed(
    () => this.evaluations()[this.currentQuestion()?.question_id],
  );
  protected readonly isLastQuestion = computed(
    () => this.currentQuestionIndex() === this.questions().length - 1,
  );
  protected readonly progressPercentage = computed(() => {
    const total = this.questions().length;
    return total ? Math.round(((this.currentQuestionIndex() + 1) / total) * 100) : 0;
  });
  protected readonly canEvaluate = computed(
    () => !this.readOnly() && !this.pendingAction() && this.answer().trim().length >= 20,
  );

  private readonly handleBeforeUnload = (event: BeforeUnloadEvent) => {
    const question = this.currentQuestion();
    if (this.pendingAction() || this.draftWrite ||
        (!this.readOnly() && question &&
          (this.persistedAnswers.get(question.question_id) ?? '') !== this.answer())) {
      event.preventDefault();
      event.returnValue = '';
    }
  };

  ngOnInit(): void {
    this.route.paramMap.pipe(
      map((params) => params.get('sessionId') ?? ''),
      switchMap((id) => {
        this.cancelDraftTimer();
        this.sessionService.deactivateSession();
        this.sessionId.set(id);
        this.loading.set(true);
        this.questions.set([]);
        this.readOnly.set(true);
        this.errorMessage.set('');
        if (id === 'demo') {
          return of(this.demoSession());
        }
        const numericId = Number(id);
        if (!Number.isSafeInteger(numericId) || numericId <= 0) {
          return of(null);
        }
        return this.uploadService.getInterviewSession(numericId).pipe(
          map((response) => response.data),
          catchError(() => of(null)),
        );
      }),
      takeUntilDestroyed(this.destroyRef),
    ).subscribe((session) => {
      this.loading.set(false);
      if (session) {
        this.showSession(session);
      } else {
        this.errorMessage.set('Could not load this interview.');
      }
    });
    window.addEventListener('beforeunload', this.handleBeforeUnload);
  }

  ngOnDestroy(): void {
    this.cancelDraftTimer();
    this.sessionService.deactivateSession();
    window.removeEventListener('beforeunload', this.handleBeforeUnload);
  }

  async canLeaveInterview(): Promise<boolean> {
    if (this.pendingAction()) {
      return false;
    }
    if (this.readOnly()) {
      return true;
    }
    if (!(await this.sessionService.requestLeave(''))) {
      return false;
    }
    return this.runAction('Saving answer…', 'Could not save your answer. Try leaving again.', () =>
      this.flushDraft(),
    );
  }

  protected onAnswerChange(event: Event): void {
    const question = this.currentQuestion();
    if (!question || this.readOnly() || this.pendingAction()) {
      return;
    }
    this.answer.set((event.target as HTMLTextAreaElement).value);
    this.evaluations.update((evaluations) => {
      const updated = { ...evaluations };
      delete updated[question.question_id];
      return updated;
    });
    this.cancelDraftTimer();
    this.draftTimer = setTimeout(() => {
      void this.flushDraft().catch(() => {
        this.errorMessage.set('Could not save your answer. Try again before leaving.');
      });
    }, 500);
  }

  protected async evaluateAnswer(): Promise<void> {
    const question = this.currentQuestion();
    if (!question || !this.canEvaluate()) {
      return;
    }
    const sessionId = Number(this.sessionId());
    const answer = this.answer();
    await this.runAction('Evaluating answer…', 'Could not evaluate your answer. Try again.', async () => {
      await this.flushDraft();
      const { data } = await firstValueFrom(
        this.evaluationService.evaluate(sessionId, question.question_id, question.question, answer),
      );
      this.evaluations.update((evaluations) => ({ ...evaluations, [question.question_id]: data }));
    });
  }

  protected async nextQuestion(): Promise<void> {
    if (!this.currentQuestion() || this.pendingAction()) {
      return;
    }
    if (!this.isLastQuestion()) {
      await this.goToQuestion(this.currentQuestionIndex() + 1);
      return;
    }
    if (this.readOnly()) {
      await this.router.navigate([this.isDemo() ? '/' : '/history']);
      return;
    }

    const sessionId = Number(this.sessionId());
    const completed = await this.runAction('Finishing interview…', 'Could not finish the interview. Try again.', async () => {
      await this.flushDraft();
      await firstValueFrom(this.uploadService.completeInterviewSession(sessionId));
      this.readOnly.set(true);
      this.sessionService.deactivateSession();
    });
    if (completed) {
      await this.router.navigate(['/history']);
    }
  }

  protected async previousQuestion(): Promise<void> {
    if (this.currentQuestionIndex() > 0 && !this.pendingAction()) {
      await this.goToQuestion(this.currentQuestionIndex() - 1);
    }
  }

  private async goToQuestion(index: number): Promise<void> {
    if (this.readOnly()) {
      this.showQuestion(index);
      return;
    }
    await this.runAction('Saving progress…', 'Could not save your progress. Try again.', async () => {
      await this.flushDraft();
      await firstValueFrom(
        this.evaluationService.updateProgressToBackend(Number(this.sessionId()), index),
      );
      this.showQuestion(index);
    });
  }

  private showSession(session: InterviewSessionDetails): void {
    const legacy = !session.questions.length;
    const answers = legacy
      ? [...session.answers].reverse().map((answer) => ({ ...answer, question_id: -answer.id }))
      : session.answers;
    const questions = legacy
      ? answers.map((answer) => ({
          question_id: -answer.id,
          question: answer.question,
          skill: '',
          difficulty: '',
        }))
      : session.questions;
    const readOnly = legacy || session.status === 'completed';
    this.readOnly.set(readOnly);
    this.candidate.set(session.candidate);
    this.questions.set(questions);
    this.persistedAnswers.clear();
    const evaluations: Record<number, InterviewFeedback> = {};
    for (const answer of answers) {
      if (answer.question_id === null) {
        continue;
      }
      this.persistedAnswers.set(answer.question_id, answer.answer ?? '');
      if (answer.feedback?.score != null) {
        evaluations[answer.question_id] = answer.feedback;
      }
    }
    this.evaluations.set(evaluations);
    const index = readOnly
      ? 0
      : Math.max(0, Math.min(session.current_question_index, questions.length - 1));
    this.showQuestion(index);
    if (!readOnly) {
      this.sessionService.activateSession(this.sessionId());
    }
  }

  private showQuestion(index: number): void {
    this.currentQuestionIndex.set(index);
    const question = this.currentQuestion();
    this.answer.set(question ? this.persistedAnswers.get(question.question_id) ?? '' : '');
  }

  private async flushDraft(): Promise<void> {
    this.cancelDraftTimer();
    while (this.draftWrite) {
      await this.draftWrite;
    }
    const question = this.currentQuestion();
    const answer = this.answer();
    if (!question || this.readOnly() ||
        (this.persistedAnswers.get(question.question_id) ?? '') === answer) {
      return;
    }
    this.draftWrite = firstValueFrom(
      this.uploadService.saveInterviewAnswer(
        Number(this.sessionId()),
        question.question_id,
        question.question,
        answer,
      ),
    ).then(() => {
      this.persistedAnswers.set(question.question_id, answer);
    });
    try {
      await this.draftWrite;
      this.errorMessage.set('');
    } finally {
      this.draftWrite = undefined;
    }
  }

  private cancelDraftTimer(): void {
    clearTimeout(this.draftTimer);
    this.draftTimer = undefined;
  }

  private async runAction(label: string, failure: string, work: () => Promise<void>): Promise<boolean> {
    this.pendingAction.set(label);
    this.errorMessage.set('');
    try {
      await work();
      return true;
    } catch {
      this.errorMessage.set(failure);
      return false;
    } finally {
      this.pendingAction.set('');
    }
  }

  private demoSession(): InterviewSessionDetails {
    const questions = demo.questions.map((question, index) => ({
      question_id: index + 1,
      question: question.text,
      skill: question.category,
      difficulty: question.difficulty,
    }));
    const answers: SavedInterviewAnswer[] = demo.questions.map((question, index) => ({
      id: index + 1,
      question_id: index + 1,
      question: question.text,
      answer: question.sampleAnswer,
      feedback: question.feedback,
    }));
    return {
      session_id: 0,
      candidate: { id: 0, name: demo.candidate.name, role: 'Frontend Engineer' },
      status: 'completed',
      current_question_index: 0,
      questions,
      answers,
    };
  }
}
