import json

from fastapi import HTTPException
from sqlalchemy import func
from sqlalchemy.orm import Session

from app.db.models import (
    CandidateProfile,
    InterviewAnswer,
    InterviewQuestionSnapshot,
    InterviewSession,
)


class InterviewPersistenceService:
    def __init__(self, db: Session):
        self.db = db

    def create_session(self, candidate_id, questions):
        session = InterviewSession(candidate_id=candidate_id)
        self.db.add(session)
        self.db.flush()
        self.db.add_all(
            InterviewQuestionSnapshot(
                session_id=session.id,
                question_id=question["question_id"],
                skill=question["skill"],
                difficulty=question["difficulty"],
                question=question["question"],
            )
            for question in questions
        )
        self.db.commit()
        return session

    def save_answer(self, session_id, question_id, question, answer, evaluation):
        self._write_answer(session_id, question_id, question, answer, evaluation)

    def save_draft_answer(self, session_id, question_id, question, answer):
        self._write_answer(session_id, question_id, question, answer)

    def _write_answer(self, session_id, question_id, question, answer, evaluation=None):
        session = self._get_session(session_id, lock=True)
        self._require_active_session(session)

        snapshots = self.db.query(InterviewQuestionSnapshot).filter_by(session_id=session_id)
        matching = snapshots.filter_by(question=question)
        if question_id is not None:
            matching = matching.filter_by(question_id=question_id)
        snapshot = matching.first()
        if snapshot is None and (question_id is not None or snapshots.first() is not None):
            raise HTTPException(status_code=422, detail="Question does not match this session")

        interview_answer = None
        if snapshot is not None:
            question_id = snapshot.question_id
            interview_answer = (
                self.db.query(InterviewAnswer)
                .filter_by(session_id=session_id, question_id=question_id)
                .order_by(InterviewAnswer.id.desc())
                .first()
            )
        if interview_answer is None:
            interview_answer = InterviewAnswer(
                session_id=session_id, question_id=question_id, question=question
            )
            self.db.add(interview_answer)
        elif evaluation is None and interview_answer.answer == answer:
            return

        interview_answer.answer = answer
        interview_answer.score = evaluation.get("score") if evaluation is not None else None
        interview_answer.feedback = json.dumps(evaluation) if evaluation is not None else None
        self.db.commit()

    def update_progress(self, session_id, current_question_index):
        session = self._get_session(session_id, lock=True)
        self._require_active_session(session)
        question_count = (
            self.db.query(InterviewQuestionSnapshot).filter_by(session_id=session_id).count()
        )
        if current_question_index >= question_count:
            raise HTTPException(status_code=422, detail="Question index is outside the session")
        session.current_question_index = current_question_index
        self.db.commit()

    def complete_session(self, session_id):
        session = self._get_session(session_id, lock=True)
        session.status = "completed"
        self.db.commit()

    def _get_session(self, session_id, *, lock=False):
        session = self.db.get(InterviewSession, session_id, with_for_update=lock)
        if session is None:
            raise HTTPException(status_code=404, detail="Interview session not found")
        return session

    @staticmethod
    def _require_active_session(session):
        if session.status == "completed":
            raise HTTPException(status_code=409, detail="Interview session is complete")

    def list_sessions(self):
        sessions = (
            self.db.query(InterviewSession, CandidateProfile)
            .join(CandidateProfile, CandidateProfile.id == InterviewSession.candidate_id)
            .order_by(InterviewSession.started_at.desc(), InterviewSession.id.desc())
            .all()
        )
        if not sessions:
            return []

        session_ids = [session.id for session, _ in sessions]
        question_counts = dict(
            self.db.query(
                InterviewQuestionSnapshot.session_id,
                func.count(InterviewQuestionSnapshot.id),
            )
            .filter(InterviewQuestionSnapshot.session_id.in_(session_ids))
            .group_by(InterviewQuestionSnapshot.session_id)
            .all()
        )
        latest_answer_ids = (
            self.db.query(func.max(InterviewAnswer.id))
            .filter(InterviewAnswer.session_id.in_(session_ids))
            .filter(InterviewAnswer.question_id.isnot(None))
            .group_by(InterviewAnswer.session_id, InterviewAnswer.question_id)
        )
        answer_counts = dict(
            self.db.query(InterviewAnswer.session_id, func.count(InterviewAnswer.id))
            .filter(InterviewAnswer.session_id.in_(session_ids))
            .filter(
                InterviewAnswer.question_id.is_(None) | InterviewAnswer.id.in_(latest_answer_ids)
            )
            .filter(InterviewAnswer.answer.isnot(None), func.trim(InterviewAnswer.answer) != "")
            .group_by(InterviewAnswer.session_id)
            .all()
        )

        history = []
        for session, candidate in sessions:
            has_snapshots = session.id in question_counts
            answered_questions = answer_counts.get(session.id, 0)
            total_questions = question_counts.get(session.id, answered_questions)
            complete = session.status == "completed"
            progress = 100 if complete else 0
            if not complete and has_snapshots:
                progress = min(100, round(session.current_question_index / total_questions * 100))
            history.append(
                {
                    "session_id": session.id,
                    "status": session.status,
                    "can_resume": not complete and has_snapshots,
                    "started_at": session.started_at.isoformat() if session.started_at else None,
                    "current_question_index": session.current_question_index,
                    "total_questions": total_questions,
                    "answered_questions": answered_questions,
                    "progress": progress,
                    "candidate": self._format_candidate(candidate),
                }
            )
        return history

    def get_session_details(self, session_id):
        session = self._get_session(session_id)
        candidate = self.db.get(CandidateProfile, session.candidate_id)
        if candidate is None:
            raise HTTPException(status_code=404, detail="Interview candidate not found")

        answers = (
            self.db.query(InterviewAnswer)
            .filter_by(session_id=session_id)
            .order_by(InterviewAnswer.id.desc())
            .all()
        )
        seen_question_ids = set()
        formatted_answers = []
        for answer in answers:
            if answer.question_id is not None:
                if answer.question_id in seen_question_ids:
                    continue
                seen_question_ids.add(answer.question_id)
            formatted_answers.append(
                {
                    "id": answer.id,
                    "question_id": answer.question_id,
                    "question": answer.question,
                    "answer": answer.answer,
                    "score": answer.score,
                    "feedback": json.loads(answer.feedback) if answer.feedback else {},
                }
            )

        questions = (
            self.db.query(InterviewQuestionSnapshot)
            .filter_by(session_id=session_id)
            .order_by(InterviewQuestionSnapshot.id)
            .all()
        )
        return {
            "session_id": session.id,
            "candidate_id": session.candidate_id,
            "status": session.status,
            "current_question_index": session.current_question_index,
            "started_at": str(session.started_at),
            "candidate": self._format_candidate(candidate),
            "questions": [
                {
                    "question_id": question.question_id,
                    "skill": question.skill,
                    "difficulty": question.difficulty,
                    "question": question.question,
                }
                for question in questions
            ],
            "answers": formatted_answers,
        }

    @staticmethod
    def _format_candidate(candidate):
        return {"id": candidate.id, "name": candidate.name, "role": candidate.role}
