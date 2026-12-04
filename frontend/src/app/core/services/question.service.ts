import { Injectable, computed, signal } from '@angular/core';

import interviewData from '../../../data/interview-session.json';

@Injectable({
  providedIn: 'root',
})
export class QuestionService {
  private readonly questions = signal(interviewData.questions || []);

  private readonly currentQuestionIndex = signal(0);

  readonly currentQuestion = computed(() => this.questions()[this.currentQuestionIndex()]);

  readonly progress = computed(() => {
    const total = this.questions().length;

    if (!total) {
      return 0;
    }

    return Math.round(((this.currentQuestionIndex() + 1) / total) * 100);
  });

  readonly questionNumber = computed(() => this.currentQuestionIndex() + 1);

  getQuestions() {
    return this.questions();
  }

  getCurrentIndex() {
    return this.currentQuestionIndex();
  }

  setCurrentIndex(index: number) {
    if (index >= 0 && index < this.questions().length) {
      this.currentQuestionIndex.set(index);
    }
  }

  nextQuestion() {
    if (this.currentQuestionIndex() < this.questions().length - 1) {
      this.currentQuestionIndex.update((i) => i + 1);
    }
  }

  previousQuestion() {
    if (this.currentQuestionIndex() > 0) {
      this.currentQuestionIndex.update((i) => i - 1);
    }
  }

  reset() {
    this.currentQuestionIndex.set(0);
  }
}
