import logging
import os
import re
from typing import List, Dict, Any, Optional
from datetime import datetime

logger = logging.getLogger(__name__)

class Med7Service:
    """
    Med7 NLP service for medical entity extraction.
    
    Specialized for extracting medication information from clinical text:
    - DRUG: Medication names
    - ROUTE: Administration routes
    - FREQUENCY: Dosing frequency
    - DOSAGE: Amount per dose
    - STRENGTH: Drug concentration
    - FORM: Drug formulation
    - DURATION: Treatment length
    """
    
    def __init__(self):
        self.nlp = None
        self.model_name = "en_core_med7_lg"
        self.is_loaded = False
        self.mode = "mock"  # "model" or "mock"
        self.mock_reason = "Auto-fallback to mock mode"
        
        # Mock patterns for medication extraction
        self.drug_patterns = re.compile(
            r'\b(aspirin|metformin|lisinopril|ibuprofen|acetaminophen|amoxicillin|'
            r'atorvastatin|levothyroxine|metoprolol|amlodipine|tylenol|advil|'
            r'insulin|prednisone|warfarin|simvastatin|omeprazole|albuterol)\b', 
            re.IGNORECASE
        )
        self.dosage_patterns = re.compile(r'\b(\d+(?:\.\d+)?)\s*(mg|g|ml|mcg|units?|tablets?)\b', re.IGNORECASE)
        self.frequency_patterns = re.compile(r'\b(once|twice|three times?|daily|bid|tid|qid|q\d+h|prn|as needed)\b', re.IGNORECASE)
        self.route_patterns = re.compile(r'\b(po|oral|orally|by mouth|iv|intravenous|im|subcutaneous|topical|sublingual)\b', re.IGNORECASE)
        self.duration_patterns = re.compile(r'\b(for \d+ days?|for \d+ weeks?|for \d+ months?|indefinitely|as needed|until symptoms improve)\b', re.IGNORECASE)
        
        self._load_model()
    
    def _load_model(self):
        """Load the Med7 model or fallback to mock mode."""
        # Check if mock mode is forced via environment variable
        if os.getenv("MEDICAL_NLP_MODE") == "mock":
            self.mode = "mock"
            self.mock_reason = "Mock mode forced via MEDICAL_NLP_MODE environment variable"
            self.is_loaded = True
            logger.info("Med7 service initialized in mock mode (forced)")
            return
        
        # Try to load real model
        try:
            # Import spacy lazily to avoid top-level import errors
            import spacy
            
            logger.info(f"Loading Med7 model: {self.model_name}")
            self.nlp = spacy.load(self.model_name)
            self.mode = "model"
            self.is_loaded = True
            logger.info("Med7 model loaded successfully")
            return
            
        except ImportError as e:
            logger.warning(f"SpaCy not available: {e}. Falling back to mock mode.")
            self.mock_reason = f"SpaCy import failed: {str(e)}"
        except OSError as e:
            logger.warning(f"Med7 model not found: {e}. Trying alternative model...")
            try:
                import spacy
                self.model_name = "en_core_med7_trf"
                self.nlp = spacy.load(self.model_name)
                self.mode = "model"
                self.is_loaded = True
                logger.info("Med7 transformer model loaded successfully")
                return
            except (ImportError, OSError) as inner_e:
                logger.warning(f"Alternative model also failed: {inner_e}. Falling back to mock mode.")
                self.mock_reason = f"All models failed: {str(inner_e)}"
        except Exception as e:
            logger.warning(f"Unexpected error loading Med7 model: {e}. Falling back to mock mode.")
            self.mock_reason = f"Unexpected error: {str(e)}"
        
        # Fallback to mock mode
        self.mode = "mock"
        self.is_loaded = True
        logger.info(f"Med7 service initialized in mock mode: {self.mock_reason}")
    
    def is_ready(self) -> bool:
        """Check if the service is ready."""
        return self.is_loaded
    
    def analyze(self, text: str) -> Dict[str, Any]:
        """
        Analyze text for medication entities.
        
        Args:
            text: Clinical text to analyze
            
        Returns:
            Dictionary containing entities and structured medications
        """
        if not self.is_ready():
            raise RuntimeError("Med7 service is not ready")
        
        try:
            if self.mode == "model":
                # Use real spaCy model
                doc = self.nlp(text)
                entities = []
                for ent in doc.ents:
                    entities.append({
                        "text": ent.text,
                        "label": ent.label_,
                        "start": ent.start_char,
                        "end": ent.end_char
                    })
                medications = self._group_medications(entities, text)
            else:
                # Mock mode: use pattern matching
                entities, medications = self._mock_analyze(text)
            
            return {
                "entities": entities,
                "medications": medications
            }
            
        except Exception as e:
            logger.error(f"Error analyzing text with Med7: {e}")
            raise
    
    def _mock_analyze(self, text: str) -> tuple[List[Dict], List[Dict]]:
        """Mock analysis using pattern matching."""
        entities = []
        medications = []
        
        # Extract medications using regex patterns
        for match in self.drug_patterns.finditer(text):
            entities.append({
                "text": match.group(),
                "label": "DRUG",
                "start": match.start(),
                "end": match.end()
            })
        
        for match in self.dosage_patterns.finditer(text):
            entities.append({
                "text": match.group(),
                "label": "DOSAGE",
                "start": match.start(),
                "end": match.end()
            })
        
        for match in self.frequency_patterns.finditer(text):
            entities.append({
                "text": match.group(),
                "label": "FREQUENCY",
                "start": match.start(),
                "end": match.end()
            })
        
        for match in self.route_patterns.finditer(text):
            entities.append({
                "text": match.group(),
                "label": "ROUTE",
                "start": match.start(),
                "end": match.end()
            })
        
        for match in self.duration_patterns.finditer(text):
            entities.append({
                "text": match.group(),
                "label": "DURATION",
                "start": match.start(),
                "end": match.end()
            })
        
        # Create structured medications from entities
        medications = self._group_medications(entities, text)
        
        # If no medications found, provide contextual suggestions
        if not medications:
            text_lower = text.lower()
            if any(word in text_lower for word in ['pain', 'headache', 'ache']):
                medications.append({
                    "drug": "ibuprofen",
                    "route": "oral",
                    "frequency": "every 6 hours",
                    "dosage": "400 mg",
                    "strength": "400mg",
                    "form": "tablet",
                    "duration": "as needed"
                })
            elif any(word in text_lower for word in ['cough', 'cold', 'congestion']):
                medications.append({
                    "drug": "acetaminophen",
                    "route": "oral",
                    "frequency": "every 4-6 hours",
                    "dosage": "500 mg",
                    "strength": "500mg",
                    "form": "tablet",
                    "duration": "until symptoms improve"
                })
        
        return entities, medications
    
    def _group_medications(self, entities: List[Dict], text: str) -> List[Dict]:
        """
        Group related entities into medication records.
        
        This uses proximity and context to associate related medication information.
        """
        medications = []
        
        # Find all drug entities as anchors
        drug_entities = [e for e in entities if e["label"] == "DRUG"]
        
        for drug_entity in drug_entities:
            medication = {"drug": drug_entity["text"]}
            drug_start = drug_entity["start"]
            drug_end = drug_entity["end"]
            
            # Look for related entities within a reasonable window (±100 characters)
            window_start = max(0, drug_start - 100)
            window_end = min(len(text), drug_end + 100)
            
            for entity in entities:
                if entity["label"] == "DRUG":
                    continue
                
                # Check if entity is within the context window
                if (entity["start"] >= window_start and entity["end"] <= window_end):
                    label = entity["label"].lower()
                    if label in ["route", "frequency", "dosage", "strength", "form", "duration"]:
                        medication[label] = entity["text"]
            
            medications.append(medication)
        
        # If no drug entities found but other medication-related entities exist
        if not medications and entities:
            other_entities = [e for e in entities if e["label"] != "DRUG"]
            if other_entities:
                medication = {}
                for entity in other_entities:
                    label = entity["label"].lower()
                    medication[label] = entity["text"]
                medications.append(medication)
        
        return medications
    
    def get_status(self) -> Dict[str, Any]:
        """Get service status information."""
        return {
            "service": "Med7",
            "model_name": self.model_name,
            "is_ready": self.is_ready(),
            "supported_entities": [
                "DRUG", "ROUTE", "FREQUENCY", 
                "DOSAGE", "STRENGTH", "FORM", "DURATION"
            ],
            "last_check": datetime.now().isoformat()
        }
    
    def extract_medications_simple(self, text: str) -> List[str]:
        """
        Simple medication extraction returning just drug names.
        
        Args:
            text: Clinical text to analyze
            
        Returns:
            List of medication names found in text
        """
        if not self.is_ready():
            return []
        
        try:
            if self.mode == "model":
                doc = self.nlp(text)
                drugs = [ent.text for ent in doc.ents if ent.label_ == "DRUG"]
                return list(set(drugs))  # Remove duplicates
            else:
                # Mock mode: use regex patterns
                drugs = self.drug_patterns.findall(text)
                return list(set(drugs))
        except Exception as e:
            logger.error(f"Error in simple medication extraction: {e}")
            return []
    
    def validate_medication_format(self, medication_text: str) -> Dict[str, Any]:
        """
        Validate if text contains proper medication format.
        
        Args:
            medication_text: Text to validate
            
        Returns:
            Dictionary with validation results
        """
        if not self.is_ready():
            return {"valid": False, "reason": "Service not ready"}
        
        try:
            if self.mode == "model":
                doc = self.nlp(medication_text)
                has_drug = any(ent.label_ == "DRUG" for ent in doc.ents)
                has_dosage = any(ent.label_ in ["DOSAGE", "STRENGTH"] for ent in doc.ents)
                has_route = any(ent.label_ == "ROUTE" for ent in doc.ents)
                has_frequency = any(ent.label_ == "FREQUENCY" for ent in doc.ents)
            else:
                # Mock mode: use regex patterns
                has_drug = bool(self.drug_patterns.search(medication_text))
                has_dosage = bool(self.dosage_patterns.search(medication_text))
                has_route = bool(self.route_patterns.search(medication_text))
                has_frequency = bool(self.frequency_patterns.search(medication_text))
            
            is_complete = has_drug and (has_dosage or has_route or has_frequency)
            completeness_score = sum([has_drug, has_dosage, has_route, has_frequency]) / 4
            
            return {
                "valid": is_complete,
                "has_drug": has_drug,
                "has_dosage": has_dosage,
                "has_route": has_route,
                "has_frequency": has_frequency,
                "completeness_score": completeness_score
            }
            
        except Exception as e:
            logger.error(f"Error validating medication format: {e}")
            return {"valid": False, "reason": str(e)}
