from typing import Annotated

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.db.database import get_db

from app.services.interview_session_service import InterviewSessionService
from app.services.answer_evaluation_service import AnswerEvaluationService
from app.services.interview_persistence_service import InterviewPersistenceService

from app.schemas.interview_schema import (
    DraftAnswerRequest,
    EvaluationRequest,
    ProgressRequest,
)

router = APIRouter()

evaluation_service = AnswerEvaluationService()
Database = Annotated[Session, Depends(get_db)]


@router.get("/start/{candidate_id}")
def start_interview(candidate_id: int, db: Database):
    result = InterviewSessionService(db).create_interview_session(candidate_id)
    session = InterviewPersistenceService(db).create_session(candidate_id, result["questions"])

    return {
        "success": True,
        "message": "Interview session created",
        "data": {
            "session_id": session.id,
            **result,
        },
    }

@router.post("/evaluate")
def evaluate_answer(request: EvaluationRequest, db: Database):

    result = evaluation_service.evaluate_answer(
        question=request.question, answer=request.answer
    )
    InterviewPersistenceService(db).save_answer(
        session_id=request.session_id,
        question_id=request.question_id,
        question=request.question,
        answer=request.answer,
        evaluation=result,
    )

    return {
        "success": True,
        "message": ("Answer evaluated successfully"),
        "data": result,
    }


@router.put("/answer")
def save_draft_answer(request: DraftAnswerRequest, db: Database):
    InterviewPersistenceService(db).save_draft_answer(
        session_id=request.session_id,
        question_id=request.question_id,
        question=request.question,
        answer=request.answer,
    )
    return {"success": True, "message": "Answer saved"}


@router.get("/session/{session_id}")
def get_session(session_id: int, db: Database):

    result = InterviewPersistenceService(db).get_session_details(session_id)

    return {"success": True, "message": ("Interview session retrieved"), "data": result}


@router.get("/sessions")
def list_sessions(db: Database):
    return {
        "success": True,
        "message": "Interview sessions retrieved",
        "data": InterviewPersistenceService(db).list_sessions(),
    }


@router.post("/session/{session_id}/complete")
def complete_session(session_id: int, db: Database):
    InterviewPersistenceService(db).complete_session(session_id)
    return {"success": True, "message": "Interview session completed"}


@router.put("/progress")
def update_progress(request: ProgressRequest, db: Database):

    InterviewPersistenceService(db).update_progress(
        request.session_id,
        request.current_question_index,
    )

    return {"success": True}
