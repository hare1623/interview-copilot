export interface Question {
  id: string;

  category: string;

  difficulty: 'Easy' | 'Medium' | 'Hard';

  text: string;

  expectedTopics: string[];

  order: number;
}
