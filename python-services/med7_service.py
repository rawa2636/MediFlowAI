import spacy
import logging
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
        self.model_name = "en_core_med7_lg"  # Using large model for better accuracy
        self.is_loaded = False
        self._load_model()
    
    def _load_model(self):
        """Load the Med7 model."""
        try:
            logger.info(f"Loading Med7 model: {self.model_name}")
            self.nlp = spacy.load(self.model_name)
            self.is_loaded = True
            logger.info("Med7 model loaded successfully")
        except OSError as e:
            logger.error(f"Failed to load Med7 model. Trying alternative model...")
            try:
                # Try the transformer model as fallback
                self.model_name = "en_core_med7_trf"
                self.nlp = spacy.load(self.model_name)
                self.is_loaded = True
                logger.info("Med7 transformer model loaded successfully")
            except OSError:
                logger.error("Failed to load any Med7 model. Please ensure models are installed.")
                self.is_loaded = False
        except Exception as e:
            logger.error(f"Unexpected error loading Med7 model: {e}")
            self.is_loaded = False
    
    def is_ready(self) -> bool:
        """Check if the service is ready."""
        return self.is_loaded and self.nlp is not None
    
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
            # Process the text
            doc = self.nlp(text)
            
            # Extract entities
            entities = []
            for ent in doc.ents:
                entities.append({
                    "text": ent.text,
                    "label": ent.label_,
                    "start": ent.start_char,
                    "end": ent.end_char
                })
            
            # Group entities into medication records
            medications = self._group_medications(entities, text)
            
            return {
                "entities": entities,
                "medications": medications
            }
            
        except Exception as e:
            logger.error(f"Error analyzing text with Med7: {e}")
            raise
    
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
            doc = self.nlp(text)
            drugs = [ent.text for ent in doc.ents if ent.label_ == "DRUG"]
            return list(set(drugs))  # Remove duplicates
        except Exception as e:
            logger.error(f"Error in simple medication extraction: {e}")
            return []
    
    def validate_medication_format(self, medication_text: str) -> Dict[str, bool]:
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
            doc = self.nlp(medication_text)
            
            has_drug = any(ent.label_ == "DRUG" for ent in doc.ents)
            has_dosage = any(ent.label_ in ["DOSAGE", "STRENGTH"] for ent in doc.ents)
            has_route = any(ent.label_ == "ROUTE" for ent in doc.ents)
            has_frequency = any(ent.label_ == "FREQUENCY" for ent in doc.ents)
            
            is_complete = has_drug and (has_dosage or has_route or has_frequency)
            
            return {
                "valid": is_complete,
                "has_drug": has_drug,
                "has_dosage": has_dosage,
                "has_route": has_route,
                "has_frequency": has_frequency,
                "completeness_score": sum([has_drug, has_dosage, has_route, has_frequency]) / 4
            }
            
        except Exception as e:
            logger.error(f"Error validating medication format: {e}")
            return {"valid": False, "reason": str(e)}
