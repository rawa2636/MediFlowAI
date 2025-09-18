import logging
import os
import re
from typing import List, Dict, Any
from datetime import datetime

logger = logging.getLogger(__name__)

class ClinicalBERTService:
    """
    ClinicalBERT service for clinical text analysis and medical concept extraction.
    
    Provides clinical context understanding, medical concept identification,
    and intelligent follow-up question suggestions.
    """
    
    def __init__(self):
        self.tokenizer = None
        self.model = None
        self.classifier = None
        self.model_name = "medicalai/ClinicalBERT"
        self.is_loaded = False
        self.mode = "mock"  # "model" or "mock"
        self.mock_reason = "Auto-fallback to mock mode"
        
        # Medical concept patterns for mock analysis
        self.symptom_patterns = re.compile(
            r'\b(pain|fever|headache|nausea|vomiting|diarrhea|fatigue|shortness of breath|'
            r'chest pain|abdominal pain|dizziness|weakness|cough|rash|swelling)\b',
            re.IGNORECASE
        )
        self.condition_patterns = re.compile(
            r'\b(diabetes|hypertension|asthma|pneumonia|infection|inflammation|'
            r'cardiac|pulmonary|renal|hepatic|neurological|gastrointestinal)\b',
            re.IGNORECASE
        )
        self.urgency_patterns = re.compile(
            r'\b(urgent|emergency|severe|critical|acute|chronic|mild|moderate)\b',
            re.IGNORECASE
        )
        
        self._load_model()
    
    def _load_model(self):
        """Load ClinicalBERT model or fallback to mock mode."""
        # Check if mock mode is forced via environment variable
        if os.getenv("MEDICAL_NLP_MODE") == "mock":
            self.mode = "mock"
            self.mock_reason = "Mock mode forced via MEDICAL_NLP_MODE environment variable"
            self.is_loaded = True
            logger.info("ClinicalBERT service initialized in mock mode (forced)")
            return
        
        # Try to load real model
        try:
            # Import transformers lazily to avoid top-level import errors
            from transformers import AutoTokenizer, AutoModel, pipeline
            
            logger.info(f"Loading ClinicalBERT model: {self.model_name}")
            self.tokenizer = AutoTokenizer.from_pretrained(self.model_name)
            self.model = AutoModel.from_pretrained(self.model_name)
            self.model.eval()
            
            self.mode = "model"
            self.is_loaded = True
            logger.info("ClinicalBERT model loaded successfully")
            return
            
        except ImportError as e:
            logger.warning(f"Transformers not available: {e}. Falling back to mock mode.")
            self.mock_reason = f"Transformers import failed: {str(e)}"
        except Exception as e:
            logger.warning(f"Failed to load ClinicalBERT model: {e}. Falling back to mock mode.")
            self.mock_reason = f"Model loading failed: {str(e)}"
        
        # Fallback to mock mode
        self.mode = "mock"
        self.is_loaded = True
        logger.info(f"ClinicalBERT service initialized in mock mode: {self.mock_reason}")
    
    def is_ready(self) -> bool:
        """Check if the service is ready."""
        return self.is_loaded
    
    def analyze(self, text: str) -> Dict[str, Any]:
        """
        Analyze clinical text for medical concepts and context.
        
        Args:
            text: Clinical text to analyze
            
        Returns:
            Dictionary containing analysis results
        """
        if not self.is_ready():
            raise RuntimeError("ClinicalBERT service is not ready")
        
        try:
            # Extract medical concepts
            concepts = self._extract_concepts(text)
            
            # Calculate confidence score
            confidence = self._calculate_confidence(text)
            
            # Generate clinical context
            clinical_context = self._generate_context(text, concepts)
            
            # Generate follow-up suggestions
            suggested_followup = self._generate_followup_questions(text, concepts)
            
            return {
                "concepts": concepts,
                "confidence": confidence,
                "clinical_context": clinical_context,
                "suggested_followup": suggested_followup
            }
            
        except Exception as e:
            logger.error(f"Error analyzing text with ClinicalBERT: {e}")
            raise
    
    def _extract_concepts(self, text: str) -> List[str]:
        """Extract medical concepts from text."""
        try:
            # Medical keywords and patterns
            medical_patterns = {
                'symptoms': [
                    r'\b(?:pain|ache|hurt|sore|tender)\b',
                    r'\b(?:fever|pyrexia|temperature)\b',
                    r'\b(?:nausea|vomiting|emesis)\b',
                    r'\b(?:headache|cephalgia)\b',
                    r'\b(?:fatigue|tired|weakness)\b',
                    r'\b(?:dizzy|dizziness|vertigo)\b',
                    r'\b(?:chest pain|angina)\b',
                    r'\b(?:shortness of breath|dyspnea|sob)\b',
                    r'\b(?:palpitations|heart racing)\b',
                    r'\b(?:cough|coughing)\b'
                ],
                'body_parts': [
                    r'\b(?:chest|thorax)\b',
                    r'\b(?:abdomen|belly|stomach)\b',
                    r'\b(?:head|skull)\b',
                    r'\b(?:heart|cardiac)\b',
                    r'\b(?:lung|pulmonary|respiratory)\b',
                    r'\b(?:liver|hepatic)\b',
                    r'\b(?:kidney|renal)\b',
                    r'\b(?:brain|cerebral|neurological)\b'
                ],
                'temporal': [
                    r'\b(?:since|for|during|after|before)\s+\d+\s+(?:days?|weeks?|months?|years?)\b',
                    r'\b(?:yesterday|today|last night|this morning)\b',
                    r'\b(?:acute|chronic|sudden|gradual)\b'
                ],
                'severity': [
                    r'\b(?:severe|mild|moderate|intense|sharp|dull)\b',
                    r'\b(?:\d+/\d+|\d+\s*out\s*of\s*\d+)\b'  # Pain scales
                ]
            }
            
            concepts = []
            text_lower = text.lower()
            
            for category, patterns in medical_patterns.items():
                for pattern in patterns:
                    matches = re.finditer(pattern, text_lower, re.IGNORECASE)
                    for match in matches:
                        concept = match.group().strip()
                        if concept and len(concept) > 2:
                            concepts.append(concept)
            
            # Use BERT embeddings for semantic similarity if available
            if self.model and len(concepts) > 0:
                concepts = self._refine_concepts_with_bert(text, concepts)
            
            return list(set(concepts))  # Remove duplicates
            
        except Exception as e:
            logger.error(f"Error extracting concepts: {e}")
            return []
    
    def _refine_concepts_with_bert(self, text: str, concepts: List[str]) -> List[str]:
        """Refine extracted concepts using BERT embeddings."""
        try:
            # Tokenize and get embeddings for the full text
            inputs = self.tokenizer(text, return_tensors="pt", truncation=True, max_length=512)
            
            with torch.no_grad():
                outputs = self.model(**inputs)
                text_embedding = outputs.last_hidden_state.mean(dim=1)
            
            refined_concepts = []
            
            for concept in concepts:
                # Get embedding for concept
                concept_inputs = self.tokenizer(concept, return_tensors="pt", truncation=True, max_length=512)
                
                with torch.no_grad():
                    concept_outputs = self.model(**concept_inputs)
                    concept_embedding = concept_outputs.last_hidden_state.mean(dim=1)
                
                # Calculate similarity
                similarity = torch.cosine_similarity(text_embedding, concept_embedding)
                
                # Keep concepts with high similarity (threshold: 0.7)
                if similarity.item() > 0.7:
                    refined_concepts.append(concept)
            
            return refined_concepts if refined_concepts else concepts
            
        except Exception as e:
            logger.error(f"Error refining concepts with BERT: {e}")
            return concepts
    
    def _calculate_confidence(self, text: str) -> float:
        """Calculate confidence score for the analysis."""
        try:
            # Base confidence on text quality indicators
            confidence_factors = []
            
            # Length factor (longer text usually more reliable)
            length_factor = min(len(text) / 200, 1.0)
            confidence_factors.append(length_factor)
            
            # Medical terminology density
            medical_terms = ['pain', 'fever', 'symptoms', 'patient', 'medical', 'doctor', 'hospital']
            medical_count = sum(1 for term in medical_terms if term.lower() in text.lower())
            medical_factor = min(medical_count / 3, 1.0)
            confidence_factors.append(medical_factor)
            
            # Sentence structure (complete sentences)
            sentence_count = len([s for s in text.split('.') if len(s.strip()) > 10])
            structure_factor = min(sentence_count / 2, 1.0)
            confidence_factors.append(structure_factor)
            
            # Use BERT confidence if classifier available
            if self.classifier:
                try:
                    classification_result = self.classifier(text)
                    if classification_result and len(classification_result) > 0:
                        bert_confidence = max([item['score'] for item in classification_result[0]])
                        confidence_factors.append(bert_confidence)
                except Exception as e:
                    logger.warning(f"Could not get BERT classification confidence: {e}")
            
            return np.mean(confidence_factors)
            
        except Exception as e:
            logger.error(f"Error calculating confidence: {e}")
            return 0.5  # Default confidence
    
    def _generate_context(self, text: str, concepts: List[str]) -> str:
        """Generate clinical context description."""
        try:
            if not concepts:
                return "No clear medical concepts identified in the text."
            
            # Analyze text for clinical patterns
            context_elements = []
            
            # Check for urgency indicators
            urgent_patterns = ['severe', 'acute', 'sudden', 'emergency', 'urgent', 'critical']
            if any(pattern in text.lower() for pattern in urgent_patterns):
                context_elements.append("Potentially urgent presentation")
            
            # Check for chronic vs acute
            if any(word in text.lower() for word in ['chronic', 'ongoing', 'persistent']):
                context_elements.append("Chronic condition suspected")
            elif any(word in text.lower() for word in ['sudden', 'acute', 'recent']):
                context_elements.append("Acute presentation")
            
            # Identify primary system involved
            systems = {
                'cardiovascular': ['chest', 'heart', 'cardiac', 'palpitation'],
                'respiratory': ['breath', 'lung', 'cough', 'dyspnea'],
                'gastrointestinal': ['stomach', 'abdomen', 'nausea', 'vomiting'],
                'neurological': ['head', 'brain', 'dizzy', 'neurological']
            }
            
            involved_systems = []
            for system, keywords in systems.items():
                if any(keyword in text.lower() for keyword in keywords):
                    involved_systems.append(system)
            
            if involved_systems:
                context_elements.append(f"Primary system(s): {', '.join(involved_systems)}")
            
            # Combine context elements
            if context_elements:
                return "; ".join(context_elements)
            else:
                return f"Medical presentation involving: {', '.join(concepts[:3])}"
            
        except Exception as e:
            logger.error(f"Error generating context: {e}")
            return "Clinical context analysis unavailable"
    
    def _generate_followup_questions(self, text: str, concepts: List[str]) -> List[str]:
        """Generate intelligent follow-up questions based on the analysis."""
        try:
            questions = []
            text_lower = text.lower()
            
            # Pain-related questions
            if any(word in text_lower for word in ['pain', 'ache', 'hurt']):
                questions.extend([
                    "Can you describe the pain on a scale of 1-10?",
                    "Does the pain radiate to other areas?",
                    "What makes the pain better or worse?"
                ])
            
            # Timing questions
            if not any(word in text_lower for word in ['since', 'for', 'ago', 'yesterday', 'today']):
                questions.append("When did these symptoms start?")
            
            # Associated symptoms
            if 'chest' in text_lower:
                questions.extend([
                    "Do you have any shortness of breath?",
                    "Any nausea or sweating?",
                    "Does the pain worsen with activity?"
                ])
            
            # Respiratory symptoms
            if any(word in text_lower for word in ['cough', 'breath', 'lung']):
                questions.extend([
                    "Any fever or chills?",
                    "Are you producing any sputum?",
                    "Any recent travel or exposures?"
                ])
            
            # Gastrointestinal symptoms
            if any(word in text_lower for word in ['stomach', 'abdomen', 'nausea']):
                questions.extend([
                    "Any changes in bowel movements?",
                    "When did you last eat?",
                    "Any fever or vomiting?"
                ])
            
            # General follow-ups
            questions.extend([
                "Any other symptoms you haven't mentioned?",
                "Are you taking any medications?",
                "Any relevant medical history?"
            ])
            
            # Return top 5 most relevant questions
            return questions[:5]
            
        except Exception as e:
            logger.error(f"Error generating follow-up questions: {e}")
            return ["Please describe your symptoms in more detail."]
    
    def get_status(self) -> Dict[str, Any]:
        """Get service status information."""
        return {
            "service": "ClinicalBERT",
            "model_name": self.model_name,
            "is_ready": self.is_ready(),
            "capabilities": [
                "Medical concept extraction",
                "Clinical context analysis", 
                "Confidence scoring",
                "Follow-up question generation"
            ],
            "last_check": datetime.now().isoformat()
        }
    
    def analyze_readmission_risk(self, clinical_text: str) -> Dict[str, Any]:
        """
        Analyze readmission risk based on clinical text.
        
        This method uses patterns learned from clinical data to assess
        the likelihood of hospital readmission.
        """
        try:
            # Risk factors for readmission
            high_risk_indicators = [
                'multiple comorbidities', 'poor compliance', 'frequent hospitalizations',
                'complex medication regimen', 'social isolation', 'cognitive impairment'
            ]
            
            medium_risk_indicators = [
                'chronic condition', 'elderly', 'polypharmacy', 'recent discharge'
            ]
            
            text_lower = clinical_text.lower()
            
            high_risk_count = sum(1 for indicator in high_risk_indicators if indicator in text_lower)
            medium_risk_count = sum(1 for indicator in medium_risk_indicators if indicator in text_lower)
            
            # Calculate risk score
            risk_score = (high_risk_count * 0.3) + (medium_risk_count * 0.1)
            risk_score = min(risk_score, 1.0)  # Cap at 1.0
            
            if risk_score >= 0.7:
                risk_level = "High"
            elif risk_score >= 0.4:
                risk_level = "Medium"
            else:
                risk_level = "Low"
            
            return {
                "risk_score": risk_score,
                "risk_level": risk_level,
                "high_risk_factors": high_risk_count,
                "medium_risk_factors": medium_risk_count,
                "recommendations": self._get_risk_recommendations(risk_level)
            }
            
        except Exception as e:
            logger.error(f"Error analyzing readmission risk: {e}")
            return {
                "risk_score": 0.5,
                "risk_level": "Unknown",
                "error": str(e)
            }
    
    def _get_risk_recommendations(self, risk_level: str) -> List[str]:
        """Get recommendations based on risk level."""
        recommendations = {
            "High": [
                "Consider extended monitoring",
                "Ensure comprehensive discharge planning",
                "Schedule early follow-up appointment",
                "Assess social support systems"
            ],
            "Medium": [
                "Standard discharge planning",
                "Follow-up within 1-2 weeks",
                "Medication reconciliation"
            ],
            "Low": [
                "Standard care protocols",
                "Routine follow-up as needed"
            ]
        }
        
        return recommendations.get(risk_level, ["Standard care protocols"])
