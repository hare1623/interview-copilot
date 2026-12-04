import { firstValueFrom } from 'rxjs';

import { STORAGE_KEYS } from '../constants/storage-keys';
import { InterviewSessionService } from './interview-session.service';
import { QuestionService } from './question.service';

describe('InterviewSessionService', () => {
  const activeKey = 'active_interview_session';
  let service: InterviewSessionService;

  beforeEach(() => {
    localStorage.removeItem(activeKey);
    localStorage.removeItem(STORAGE_KEYS.INTERVIEW_HISTORY);
    service = new InterviewSessionService();
  });

  afterEach(() => {
    localStorage.removeItem(activeKey);
    localStorage.removeItem(STORAGE_KEYS.INTERVIEW_HISTORY);
  });

  it('handles an empty store and requires an active session for snapshots', async () => {
    expect(await firstValueFrom(service.loadSession('unknown'))).toBeNull();
    expect(service.getAnswer('q1')).toBe('');
    service.updateAnswer('q1', 'Draft');
    service.updateProgress(0);
    service.completeSession();
    expect(service.currentSession()).toBeNull();
    expect(() => service.saveSnapshot({
      sessionId: 'unknown', currentQuestionIndex: 0, answer: '', score: 0, progress: 0,
      isEvaluated: false,
    })).toThrow('No active session');
    expect(await service.requestLeave('/history')).toBe(true);
  });

  it('stores edits to the same question, saves progress, and archives the completed session', async () => {
    const session = service.createSession('candidate-1', 4);
    expect(service.sessionActive()).toBe(true);
    service.updateAnswer('q1', 'Initial answer');
    service.updateAnswer('q1', 'Edited answer');
    service.updateAnswer('q2', 'Second answer');
    expect(service.getAnswer('q1')).toBe('Edited answer');
    expect(service.getAnswer('missing')).toBe('');
    expect(service.currentSession()?.answers).toHaveLength(2);
    service.updateProgress(1);
    expect(service.currentSession()?.progress).toBe(50);

    await firstValueFrom(service.saveSnapshot({
      sessionId: session.id, currentQuestionIndex: 2, answer: '', score: 8, progress: 75,
      isEvaluated: true,
    }));
    const restored = new InterviewSessionService();
    expect(await firstValueFrom(restored.loadSession(session.id))).toMatchObject({
      id: session.id, candidateId: 'candidate-1', currentQuestionIndex: 2, score: 8, progress: 75,
    });
    expect(restored.getAnswer('q1')).toBe('Edited answer');

    service.completeSession();
    expect(service.sessionActive()).toBe(false);
    expect(JSON.parse(localStorage.getItem(STORAGE_KEYS.INTERVIEW_HISTORY)!)).toEqual([
      expect.objectContaining({ id: session.id, status: 'completed' }),
    ]);
    expect(await firstValueFrom(restored.loadSession(session.id))).toMatchObject({
      status: 'completed',
    });
  });
});

describe('QuestionService', () => {
  it('moves between sample questions, rejects out-of-range indexes, and resets progress', () => {
    const service = new QuestionService();
    const [first, second] = service.getQuestions();
    service.previousQuestion();
    expect(service.currentQuestion()).toBe(first);
    expect(service.questionNumber()).toBe(1);
    expect(service.progress()).toBe(50);

    service.nextQuestion();
    service.nextQuestion();
    service.setCurrentIndex(-1);
    service.setCurrentIndex(service.getQuestions().length);
    expect(service.getCurrentIndex()).toBe(1);
    expect(service.currentQuestion()).toBe(second);
    expect(service.progress()).toBe(100);

    service.previousQuestion();
    expect(service.getCurrentIndex()).toBe(0);
    service.setCurrentIndex(1);
    expect(service.questionNumber()).toBe(2);
    service.reset();
    expect(service.currentQuestion()).toBe(first);
  });
});
