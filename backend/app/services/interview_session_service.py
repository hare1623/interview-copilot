from sqlalchemy.orm import Session

from app.db.database import SessionLocal

from app.db.models import CandidateProfile

from app.services.question_retrieval_service import QuestionRetrievalService
import json


class InterviewSessionService:

    def __init__(self, db: Session | None = None):

        self.db = db if db is not None else SessionLocal()

        self.question_service = QuestionRetrievalService(self.db)

    def create_interview_session(self, candidate_id):

        candidate = (
            self.db.query(CandidateProfile)
            .filter(CandidateProfile.id == candidate_id)
            .first()
        )

        if not candidate:

            raise Exception("Candidate not found")

        skills = json.loads(candidate.skills or "[]")
        if not isinstance(skills, list):
            skills = []

        interview_questions = self.question_service.build_profile_interview_set(
            extracted_skills=skills,
            experience_years=candidate.experience_years,
            candidate_role=candidate.role,
            profile_summary=candidate.summary,
        )

        return {
            "candidate": {
                "id": candidate.id,
                "name": candidate.name,
                "role": candidate.role,
            },
            "questions": (interview_questions),
        }
