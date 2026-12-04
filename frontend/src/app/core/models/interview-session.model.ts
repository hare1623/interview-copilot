import { EvaluationResult } from './evaluation.model';

export type InterviewSessionStatus = 'active' | 'completed' | 'paused';

export interface InterviewAnswer {
  questionId: string;

  content: string;

  evaluation?: EvaluationResult;

  createdAt: string;

  updatedAt: string;
}

export interface InterviewSession {
  id: string;

  candidateId: string;

  status: 'active' | 'paused' | 'completed';

  currentQuestionIndex: number;

  totalQuestions: number;

  score: number;

  progress: number;

  answers: InterviewAnswer[];

  createdAt: string;

  updatedAt: string;

  completedAt?: string;
}

export interface Candidate {
  id: number;
  name: string;
  role: string;
}

export interface InterviewQuestion {
  question_id: number;
  skill: string;
  difficulty: string;
  question: string;
}

export interface InterviewStartResponse {
  session_id: number;
  candidate: Candidate;
  questions: InterviewQuestion[];
}

export interface InterviewHistoryItem {
  session_id: number;
  status: string;
  can_resume: boolean;
  started_at: string | null;
  current_question_index: number;
  total_questions: number;
  answered_questions: number;
  progress: number;
  candidate: Candidate;
}

export interface InterviewFeedback {
  score?: number;
  strengths?: string[];
  weaknesses?: string[];
  improvements?: string[];
}

export interface SavedInterviewAnswer {
  id: number;
  question_id: number | null;
  question: string;
  answer: string | null;
  feedback: InterviewFeedback;
}

export interface InterviewSessionDetails extends InterviewStartResponse {
  status: string;
  current_question_index: number;
  answers: SavedInterviewAnswer[];
}

export interface InterviewSessionSnapshot {
  sessionId: string;
  currentQuestionIndex: number;
  answer: string;
  score: number;
  progress: number;
  isEvaluated: boolean;
}
