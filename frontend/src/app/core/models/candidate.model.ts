export interface Candidate {
  id: string;

  name: string;

  email?: string;

  location: string;

  level: string;

  skills: string[];

  resumeUrl?: string;
}
