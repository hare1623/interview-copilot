import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { InterviewHistoryItem, InterviewSessionDetails } from '../models/interview-session.model';

@Injectable({
  providedIn: 'root',
})
export class UploadService {
  private http = inject(HttpClient);

  private baseUrl = 'http://127.0.0.1:8000';

  uploadResume(file: File): Observable<any> {
    const formData = new FormData();

    formData.append('file', file);

    return this.http.post(`${this.baseUrl}/upload/resume`, formData);
  }

  analyzeResume(file: File): Observable<any> {
    const formData = new FormData();

    formData.append('file', file);

    return this.http.post(`${this.baseUrl}/analyze/resume`, formData);
  }

  startInterview(candidateId: number): Observable<any> {
    return this.http.get(`${this.baseUrl}/interview/start/${candidateId}`);
  }

  getInterviewSession(sessionId: number) {
    return this.http.get<{ data: InterviewSessionDetails }>(
      `${this.baseUrl}/interview/session/${sessionId}`,
    );
  }

  getInterviewSessions(): Observable<{ success: boolean; data: InterviewHistoryItem[] }> {
    return this.http.get<{ success: boolean; data: InterviewHistoryItem[] }>(
      `${this.baseUrl}/interview/sessions`,
    );
  }

  completeInterviewSession(sessionId: number): Observable<{ success: boolean }> {
    return this.http.post<{ success: boolean }>(
      `${this.baseUrl}/interview/session/${sessionId}/complete`,
      {},
    );
  }

  saveInterviewAnswer(
    sessionId: number,
    questionId: number,
    question: string,
    answer: string,
  ): Observable<{ success: boolean }> {
    return this.http.put<{ success: boolean }>(`${this.baseUrl}/interview/answer`, {
      session_id: sessionId,
      question_id: questionId,
      question,
      answer,
    });
  }
}
