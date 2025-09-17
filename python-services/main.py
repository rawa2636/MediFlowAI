from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
import uvicorn
import logging
from typing import List, Dict, Any, Optional

from med7_service import Med7Service
from clinical_bert_service import ClinicalBERTService
from hpo_service import HPOService

# Configure logging
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

app = FastAPI(
    title="Medical NLP Services API",
    description="Advanced medical NLP services for clinical text analysis",
    version="1.0.0"
)

# CORS middleware for frontend integration
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # Configure appropriately for production
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Initialize services
try:
    med7_service = Med7Service()
    clinical_bert_service = ClinicalBERTService()
    hpo_service = HPOService()
    logger.info("All medical NLP services initialized successfully")
except Exception as e:
    logger.error(f"Failed to initialize services: {e}")
    raise

# Request/Response models
class TextAnalysisRequest(BaseModel):
    text: str

class Med7Entity(BaseModel):
    text: str
    label: str
    start: int
    end: int

class Med7Medication(BaseModel):
    drug: Optional[str] = None
    route: Optional[str] = None
    frequency: Optional[str] = None
    dosage: Optional[str] = None
    strength: Optional[str] = None
    form: Optional[str] = None
    duration: Optional[str] = None

class Med7Response(BaseModel):
    entities: List[Med7Entity]
    medications: List[Med7Medication]

class ClinicalBERTResponse(BaseModel):
    concepts: List[str]
    confidence: float
    clinical_context: str
    suggested_followup: List[str]

class HPOTerm(BaseModel):
    hpo_id: str
    label: str
    confidence: float
    definition: Optional[str] = None

class HPOResponse(BaseModel):
    matched_terms: List[HPOTerm]
    phenotype_categories: List[str]
    related_conditions: List[str]

class CompleteAnalysisResponse(BaseModel):
    med7: Med7Response
    clinicalBert: ClinicalBERTResponse
    hpo: HPOResponse
    timestamp: str

# Health check endpoint
@app.get("/health")
async def health_check():
    """Health check endpoint for service monitoring."""
    return {
        "status": "healthy",
        "services": {
            "med7": med7_service.is_ready(),
            "clinical_bert": clinical_bert_service.is_ready(),
            "hpo": hpo_service.is_ready()
        }
    }

# Med7 endpoints
@app.post("/med7/analyze", response_model=Med7Response)
async def analyze_medications(request: TextAnalysisRequest):
    """
    Extract medication information using Med7 NLP model.
    
    Analyzes clinical text to identify:
    - DRUG: Medication names
    - ROUTE: Administration routes (PO, IV, etc.)
    - FREQUENCY: Dosing frequency (bid, tid, etc.)
    - DOSAGE: Amount per dose
    - STRENGTH: Drug concentration
    - FORM: Drug formulation (tablet, capsule, etc.)
    - DURATION: Treatment length
    """
    try:
        if not request.text.strip():
            raise HTTPException(status_code=400, detail="Text cannot be empty")
        
        result = med7_service.analyze(request.text)
        return Med7Response(**result)
    
    except Exception as e:
        logger.error(f"Med7 analysis failed: {e}")
        raise HTTPException(
            status_code=500, 
            detail=f"Medication analysis failed: {str(e)}"
        )

# ClinicalBERT endpoints
@app.post("/clinical-bert/analyze", response_model=ClinicalBERTResponse)
async def analyze_clinical_text(request: TextAnalysisRequest):
    """
    Analyze clinical text using ClinicalBERT for medical concept extraction.
    
    Provides:
    - Medical concept identification
    - Clinical context understanding
    - Confidence scoring
    - Suggested follow-up questions
    """
    try:
        if not request.text.strip():
            raise HTTPException(status_code=400, detail="Text cannot be empty")
        
        result = clinical_bert_service.analyze(request.text)
        return ClinicalBERTResponse(**result)
    
    except Exception as e:
        logger.error(f"ClinicalBERT analysis failed: {e}")
        raise HTTPException(
            status_code=500, 
            detail=f"Clinical text analysis failed: {str(e)}"
        )

# HPO endpoints
@app.post("/hpo/classify", response_model=HPOResponse)
async def classify_phenotypes(request: TextAnalysisRequest):
    """
    Classify medical phenotypes using Human Phenotype Ontology.
    
    Maps clinical descriptions to standardized HPO terms:
    - Phenotype identification
    - HPO term matching with confidence scores
    - Related condition suggestions
    - Phenotype categorization
    """
    try:
        if not request.text.strip():
            raise HTTPException(status_code=400, detail="Text cannot be empty")
        
        result = hpo_service.classify(request.text)
        return HPOResponse(**result)
    
    except Exception as e:
        logger.error(f"HPO classification failed: {e}")
        raise HTTPException(
            status_code=500, 
            detail=f"Phenotype classification failed: {str(e)}"
        )

# Complete analysis endpoint
@app.post("/analyze/complete", response_model=CompleteAnalysisResponse)
async def complete_analysis(request: TextAnalysisRequest):
    """
    Perform comprehensive medical text analysis using all available models.
    
    Combines Med7, ClinicalBERT, and HPO analysis for complete medical understanding.
    """
    try:
        if not request.text.strip():
            raise HTTPException(status_code=400, detail="Text cannot be empty")
        
        # Run all analyses in parallel for better performance
        import asyncio
        from datetime import datetime
        
        async def run_med7():
            return med7_service.analyze(request.text)
        
        async def run_clinical_bert():
            return clinical_bert_service.analyze(request.text)
        
        async def run_hpo():
            return hpo_service.classify(request.text)
        
        # Execute all analyses concurrently
        med7_result, clinical_bert_result, hpo_result = await asyncio.gather(
            run_med7(),
            run_clinical_bert(),
            run_hpo(),
            return_exceptions=True
        )
        
        # Handle any exceptions
        if isinstance(med7_result, Exception):
            logger.error(f"Med7 analysis failed: {med7_result}")
            med7_result = {"entities": [], "medications": []}
        
        if isinstance(clinical_bert_result, Exception):
            logger.error(f"ClinicalBERT analysis failed: {clinical_bert_result}")
            clinical_bert_result = {
                "concepts": [], 
                "confidence": 0.0, 
                "clinical_context": "", 
                "suggested_followup": []
            }
        
        if isinstance(hpo_result, Exception):
            logger.error(f"HPO classification failed: {hpo_result}")
            hpo_result = {
                "matched_terms": [], 
                "phenotype_categories": [], 
                "related_conditions": []
            }
        
        return CompleteAnalysisResponse(
            med7=Med7Response(**med7_result),
            clinicalBert=ClinicalBERTResponse(**clinical_bert_result),
            hpo=HPOResponse(**hpo_result),
            timestamp=datetime.now().isoformat()
        )
    
    except Exception as e:
        logger.error(f"Complete analysis failed: {e}")
        raise HTTPException(
            status_code=500, 
            detail=f"Complete medical analysis failed: {str(e)}"
        )

# Service status endpoints
@app.get("/med7/status")
async def med7_status():
    """Get Med7 service status and model information."""
    return med7_service.get_status()

@app.get("/clinical-bert/status")
async def clinical_bert_status():
    """Get ClinicalBERT service status and model information."""
    return clinical_bert_service.get_status()

@app.get("/hpo/status")
async def hpo_status():
    """Get HPO service status and ontology information."""
    return hpo_service.get_status()

if __name__ == "__main__":
    uvicorn.run(
        "main:app",
        host="0.0.0.0",
        port=8001,
        reload=False,
        access_log=True
    )
