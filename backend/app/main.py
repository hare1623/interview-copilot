from fastapi import FastAPI
from app.api.upload import router as upload_router
from app.config import settings
from app.db.database import initialize_database
from app.api.analyze import router as analyze_router
from app.api.interview import router as interview_router
from app.exceptions.handlers import global_exception_handler
from fastapi.middleware.cors import CORSMiddleware

initialize_database()
app = FastAPI(debug=False)
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.FRONTEND_ORIGINS,
    allow_methods=["GET", "POST", "PUT"],
    allow_headers=["Content-Type"],
)
app.add_exception_handler(Exception, global_exception_handler)
app.include_router(upload_router, prefix="/upload", tags=["Upload"])
app.include_router(analyze_router, prefix="/analyze", tags=["Analyze"])
app.include_router(interview_router, prefix="/interview", tags=["Interview"])


@app.get("/")
def root():
    return {"message": "Backend running successfully"}
