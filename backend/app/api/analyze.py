import shutil
from pathlib import Path
from uuid import uuid4

from fastapi import APIRouter, UploadFile, File

from app.schemas.response_schema import APIResponseSchema
from app.services.resume_analysis_service import ResumeAnalysisService

router = APIRouter()

UPLOAD_FOLDER = Path("uploads")

analysis_service = ResumeAnalysisService()


@router.post("/resume", response_model=APIResponseSchema)
def analyze_resume(file: UploadFile = File(...)):
    UPLOAD_FOLDER.mkdir(exist_ok=True)
    file_path = UPLOAD_FOLDER / f"{uuid4().hex}.pdf"
    with file_path.open("wb") as buffer:

        shutil.copyfileobj(file.file, buffer)

    result = analysis_service.analyze_resume(file_path=str(file_path))

    return {"success": True, "message": "Resume analyzed successfully", "data": result}
