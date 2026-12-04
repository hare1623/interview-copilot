from pydantic import BaseModel, Field


class EvaluationRequest(BaseModel):
    session_id: int

    question_id: int | None = None

    question: str

    answer: str


class ProgressRequest(BaseModel):
    session_id: int
    current_question_index: int = Field(ge=0)


class DraftAnswerRequest(BaseModel):
    session_id: int
    question_id: int
    question: str
    answer: str
