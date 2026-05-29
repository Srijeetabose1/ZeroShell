from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
from typing import List, Optional
from gemini_agent import generate_test_cases

router = APIRouter()


class TestCaseRequest(BaseModel):
    repo_url: str
    framework: Optional[str] = "Auto-detect"
    test_types: List[str] = ["unit", "integration"]
    custom_instructions: Optional[str] = ""


@router.post("/generate")
async def generate(req: TestCaseRequest):
    try:
        result = generate_test_cases(
            repo_url=req.repo_url,
            framework=req.framework or "Auto-detect",
            test_types=req.test_types,
            custom_instructions=req.custom_instructions or "",
        )
        return result
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))
