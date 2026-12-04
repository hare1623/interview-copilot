import { Injectable, signal } from '@angular/core';
import { Observable, of } from 'rxjs';

import { InterviewSession, InterviewSessionSnapshot } from '../models/interview-session.model';
import { STORAGE_KEYS } from '../constants/storage-keys';

@Injectable({ providedIn: 'root' })
export class InterviewSessionService {
  readonly sessionActive = signal(false);
  readonly showLeaveModal = signal(false);
  readonly currentSession = signal<InterviewSession | null>(null);

  readonly isLoading = signal(false);

  readonly hasUnsavedChanges = signal(false);
  private readonly HISTORY_KEY = 'interview_history';
  private readonly STORAGE_KEY = 'active_interview_session';
  private pendingResolve: ((allowed: boolean) => void) | null = null;
  private pendingRoute: string | null = null;

  /** Request to leave an active interview. Resolves when the user confirms or cancels. */
  requestLeave(targetRoute: string): Promise<boolean> {
    if (!this.sessionActive()) {
      return Promise.resolve(true);
    }

    this.pendingRoute = targetRoute;
    this.showLeaveModal.set(true);

    return new Promise<boolean>((resolve) => {
      this.pendingResolve = resolve;
    });
  }

  /** User confirmed leaving — returns the pending destination route. */
  confirmLeave(): string | null {
    const target = this.pendingRoute;
    this.showLeaveModal.set(false);
    this.pendingResolve?.(true);
    this.clearPending();
    return target;
  }

  cancelLeave(): void {
    this.showLeaveModal.set(false);
    this.pendingResolve?.(false);
    this.clearPending();
  }

  activateSession(_sessionId: string): void {
    this.sessionActive.set(true);
  }

  deactivateSession(): void {
    this.sessionActive.set(false);
  }

  // saveSnapshot(_snapshot: InterviewSessionSnapshot): Observable<InterviewSession> {
  //   return of({
  //     id: _snapshot.sessionId,
  //     status: 'active',
  //     currentQuestionIndex: _snapshot.currentQuestionIndex,
  //     totalQuestions: 0,
  //     answers: [],
  //     score: _snapshot.score,
  //     progress: _snapshot.progress,
  //     createdAt: new Date().toISOString(),
  //     updatedAt: new Date().toISOString(),
  //   });
  // }
  saveSnapshot(snapshot: InterviewSessionSnapshot): Observable<InterviewSession> {
    const session = this.currentSession();

    if (!session) {
      throw new Error('No active session');
    }

    const updatedSession: InterviewSession = {
      ...session,

      currentQuestionIndex: snapshot.currentQuestionIndex,

      score: snapshot.score,

      progress: snapshot.progress,

      updatedAt: new Date().toISOString(),
    };

    localStorage.setItem(this.STORAGE_KEY, JSON.stringify(updatedSession));

    this.currentSession.set(updatedSession);

    return of(updatedSession);
  }

  createSession(candidateId: string, totalQuestions: number): InterviewSession {
    const session: InterviewSession = {
      id: crypto.randomUUID(),

      candidateId,

      status: 'active',

      currentQuestionIndex: 0,

      totalQuestions,

      answers: [],

      score: 0,

      progress: 0,

      createdAt: new Date().toISOString(),

      updatedAt: new Date().toISOString(),
    };

    this.currentSession.set(session);

    localStorage.setItem(this.STORAGE_KEY, JSON.stringify(session));

    this.activateSession(session.id);

    return session;
  }

  // loadSession(sessionId: string): Observable<InterviewSession | null> {
  //   return of({
  //     id: sessionId,
  //     status: 'active',
  //     currentQuestionIndex: 0,
  //     totalQuestions: 5,
  //     answers: [],
  //     score: 0,
  //     progress: 0,
  //     createdAt: new Date().toISOString(),
  //     updatedAt: new Date().toISOString(),
  //   });
  // }
  loadSession(sessionId: string): Observable<InterviewSession | null> {
    const raw = localStorage.getItem(this.STORAGE_KEY);

    if (!raw) {
      return of(null);
    }

    const session = JSON.parse(raw) as InterviewSession;

    this.currentSession.set(session);

    return of(session);
  }

  updateAnswer(questionId: string, content: string): void {
    const session = this.currentSession();

    if (!session) {
      return;
    }

    const existingAnswer = session.answers.find((a) => a.questionId === questionId);

    if (existingAnswer) {
      existingAnswer.content = content;

      existingAnswer.updatedAt = new Date().toISOString();
    } else {
      session.answers.push({
        questionId,

        content,

        createdAt: new Date().toISOString(),

        updatedAt: new Date().toISOString(),
      });
    }

    session.updatedAt = new Date().toISOString();

    this.currentSession.set({
      ...session,
    });

    localStorage.setItem(this.STORAGE_KEY, JSON.stringify(session));
  }

  getAnswer(questionId: string): string {
    const session = this.currentSession();

    if (!session) {
      return '';
    }

    return session.answers.find((a) => a.questionId === questionId)?.content ?? '';
  }

  updateProgress(currentQuestionIndex: number): void {
    const session = this.currentSession();

    if (!session) {
      return;
    }

    session.currentQuestionIndex = currentQuestionIndex;

    session.progress = Math.round(((currentQuestionIndex + 1) / session.totalQuestions) * 100);

    session.updatedAt = new Date().toISOString();

    this.currentSession.set({
      ...session,
    });

    localStorage.setItem(this.STORAGE_KEY, JSON.stringify(session));
  }

  completeSession(): void {
    const session = this.currentSession();

    if (!session) {
      return;
    }

    session.status = 'completed';

    session.updatedAt = new Date().toISOString();

    this.saveToHistory(session);

    localStorage.setItem(this.STORAGE_KEY, JSON.stringify(session));

    this.currentSession.set({
      ...session,
    });

    this.sessionActive.set(false);
  }

  private saveToHistory(session: InterviewSession): void {
    const history = JSON.parse(localStorage.getItem(STORAGE_KEYS.INTERVIEW_HISTORY) || '[]');

    history.unshift(session);

    localStorage.setItem(STORAGE_KEYS.INTERVIEW_HISTORY, JSON.stringify(history));
  }

  private clearPending(): void {
    this.pendingResolve = null;
    this.pendingRoute = null;
  }
}
