from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
from typing import List, Optional
from gemini_agent import generate_code_review

router = APIRouter()


class CodeReviewRequest(BaseModel):
    repo_url: str
    focus_areas: Optional[List[str]] = ["security", "performance", "code quality"]


@router.post("/generate")
async def review(req: CodeReviewRequest):
    try:
        result = generate_code_review(
            repo_url=req.repo_url,
            focus_areas=req.focus_areas or [],
        )
        return result
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))
