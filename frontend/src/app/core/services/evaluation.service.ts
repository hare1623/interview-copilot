import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';

import { InterviewFeedback } from '../models';

@Injectable({
  providedIn: 'root',
})
export class EvaluationService {
  private http = inject(HttpClient);

  private baseUrl = 'http://127.0.0.1:8000';

  evaluate(sessionId: number, questionId: number, question: string, answer: string) {
    return this.http.post<{ data: InterviewFeedback }>(`${this.baseUrl}/interview/evaluate`, {
      session_id: sessionId,
      question_id: questionId,
      question,
      answer,
    });
  }

  updateProgressToBackend(sessionId: number, currentQuestionIndex: number) {
    return this.http.put(`${this.baseUrl}/interview/progress`, {
      session_id: sessionId,
      current_question_index: currentQuestionIndex,
    });
  }
}
