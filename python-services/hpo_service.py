import json
import requests
import logging
from typing import List, Dict, Any, Optional
import re
from datetime import datetime
from pathlib import Path
import pickle
import os

logger = logging.getLogger(__name__)

class HPOService:
    """
    Human Phenotype Ontology (HPO) service for phenotype classification.
    
    Maps clinical descriptions to standardized HPO terms and provides
    phenotype-based medical insights.
    """
    
    def __init__(self):
        self.hpo_data = {}
        self.term_mappings = {}
        self.is_loaded = False
        self.api_base_url = "https://hpo.jax.org/api"
        self._load_hpo_data()
    
    def _load_hpo_data(self):
        """Load HPO ontology data."""
        try:
            # Try to load cached HPO data first
            cache_file = Path("hpo_cache.pkl")
            
            if cache_file.exists():
                logger.info("Loading HPO data from cache...")
                with open(cache_file, 'rb') as f:
                    cached_data = pickle.load(f)
                    self.hpo_data = cached_data.get('hpo_data', {})
                    self.term_mappings = cached_data.get('term_mappings', {})
                
                if self.hpo_data:
                    self.is_loaded = True
                    logger.info("HPO data loaded from cache successfully")
                    return
            
            # Load basic HPO term mappings
            self._initialize_basic_mappings()
            self.is_loaded = True
            logger.info("HPO service initialized with basic mappings")
            
        except Exception as e:
            logger.error(f"Failed to load HPO data: {e}")
            self._initialize_basic_mappings()
            self.is_loaded = True
    
    def _initialize_basic_mappings(self):
        """Initialize basic HPO term mappings for common medical terms."""
        self.term_mappings = {
            # Cardiovascular terms
            'chest pain': {'hpo_id': 'HP:0100749', 'label': 'Chest pain', 'category': 'cardiovascular'},
            'palpitations': {'hpo_id': 'HP:0001962', 'label': 'Palpitations', 'category': 'cardiovascular'},
            'shortness of breath': {'hpo_id': 'HP:0002094', 'label': 'Dyspnea', 'category': 'respiratory'},
            'dyspnea': {'hpo_id': 'HP:0002094', 'label': 'Dyspnea', 'category': 'respiratory'},
            
            # Respiratory terms
            'cough': {'hpo_id': 'HP:0012735', 'label': 'Cough', 'category': 'respiratory'},
            'wheezing': {'hpo_id': 'HP:0030828', 'label': 'Wheezing', 'category': 'respiratory'},
            
            # Neurological terms
            'headache': {'hpo_id': 'HP:0002315', 'label': 'Headache', 'category': 'neurological'},
            'dizziness': {'hpo_id': 'HP:0002321', 'label': 'Vertigo', 'category': 'neurological'},
            'seizure': {'hpo_id': 'HP:0001250', 'label': 'Seizure', 'category': 'neurological'},
            
            # Gastrointestinal terms
            'nausea': {'hpo_id': 'HP:0002018', 'label': 'Nausea', 'category': 'gastrointestinal'},
            'vomiting': {'hpo_id': 'HP:0002013', 'label': 'Vomiting', 'category': 'gastrointestinal'},
            'abdominal pain': {'hpo_id': 'HP:0002027', 'label': 'Abdominal pain', 'category': 'gastrointestinal'},
            'diarrhea': {'hpo_id': 'HP:0002014', 'label': 'Diarrhea', 'category': 'gastrointestinal'},
            
            # General symptoms
            'fever': {'hpo_id': 'HP:0001945', 'label': 'Fever', 'category': 'general'},
            'fatigue': {'hpo_id': 'HP:0012378', 'label': 'Fatigue', 'category': 'general'},
            'weight loss': {'hpo_id': 'HP:0001824', 'label': 'Weight loss', 'category': 'general'},
            
            # Musculoskeletal terms
            'joint pain': {'hpo_id': 'HP:0002829', 'label': 'Arthralgia', 'category': 'musculoskeletal'},
            'muscle pain': {'hpo_id': 'HP:0003326', 'label': 'Myalgia', 'category': 'musculoskeletal'},
            
            # Psychiatric terms
            'anxiety': {'hpo_id': 'HP:0000739', 'label': 'Anxiety', 'category': 'psychiatric'},
            'depression': {'hpo_id': 'HP:0000716', 'label': 'Depression', 'category': 'psychiatric'},
        }
        
        # Create reverse mapping for faster lookup
        self.hpo_data = {}
        for term, data in self.term_mappings.items():
            self.hpo_data[data['hpo_id']] = {
                'label': data['label'],
                'synonyms': [term],
                'category': data['category'],
                'definition': f"Medical condition characterized by {term}"
            }
    
    def is_ready(self) -> bool:
        """Check if the service is ready."""
        return self.is_loaded
    
    def classify(self, text: str) -> Dict[str, Any]:
        """
        Classify phenotypes in clinical text using HPO ontology.
        
        Args:
            text: Clinical text to analyze
            
        Returns:
            Dictionary containing HPO classification results
        """
        if not self.is_ready():
            raise RuntimeError("HPO service is not ready")
        
        try:
            # Find matching HPO terms
            matched_terms = self._find_matching_terms(text)
            
            # Extract phenotype categories
            phenotype_categories = self._extract_categories(matched_terms)
            
            # Get related conditions
            related_conditions = self._get_related_conditions(matched_terms)
            
            return {
                "matched_terms": matched_terms,
                "phenotype_categories": phenotype_categories,
                "related_conditions": related_conditions
            }
            
        except Exception as e:
            logger.error(f"Error classifying phenotypes: {e}")
            raise
    
    def _find_matching_terms(self, text: str) -> List[Dict[str, Any]]:
        """Find HPO terms that match the input text."""
        matched_terms = []
        text_lower = text.lower()
        
        # Direct term matching
        for term, data in self.term_mappings.items():
            if term.lower() in text_lower:
                confidence = self._calculate_term_confidence(term, text)
                
                matched_terms.append({
                    "hpo_id": data['hpo_id'],
                    "label": data['label'],
                    "confidence": confidence,
                    "definition": self.hpo_data.get(data['hpo_id'], {}).get('definition', '')
                })
        
        # Fuzzy matching for partial terms
        for term, data in self.term_mappings.items():
            words = term.lower().split()
            if len(words) > 1:
                # Check if most words from the term appear in text
                word_matches = sum(1 for word in words if word in text_lower)
                if word_matches >= len(words) * 0.7:  # 70% of words match
                    confidence = (word_matches / len(words)) * 0.8  # Reduced confidence for fuzzy match
                    
                    # Avoid duplicates
                    if not any(t['hpo_id'] == data['hpo_id'] for t in matched_terms):
                        matched_terms.append({
                            "hpo_id": data['hpo_id'],
                            "label": data['label'],
                            "confidence": confidence,
                            "definition": self.hpo_data.get(data['hpo_id'], {}).get('definition', '')
                        })
        
        # Sort by confidence
        matched_terms.sort(key=lambda x: x['confidence'], reverse=True)
        
        return matched_terms[:10]  # Return top 10 matches
    
    def _calculate_term_confidence(self, term: str, text: str) -> float:
        """Calculate confidence score for term matching."""
        try:
            text_lower = text.lower()
            term_lower = term.lower()
            
            # Exact match gets high confidence
            if term_lower in text_lower:
                # Check context for better confidence
                context_words = ['patient', 'reports', 'complains', 'experiencing', 'symptoms']
                context_present = any(word in text_lower for word in context_words)
                
                # Check for negation
                negation_words = ['no', 'not', 'without', 'denies', 'absent']
                term_start = text_lower.find(term_lower)
                
                if term_start > 0:
                    # Check 50 characters before the term for negation
                    context_before = text_lower[max(0, term_start-50):term_start]
                    negated = any(neg in context_before for neg in negation_words)
                    
                    if negated:
                        return 0.2  # Low confidence for negated terms
                
                base_confidence = 0.9 if context_present else 0.7
                
                # Adjust based on term specificity
                term_words = len(term.split())
                specificity_bonus = min(term_words * 0.05, 0.1)
                
                return min(base_confidence + specificity_bonus, 1.0)
            
            return 0.0
            
        except Exception as e:
            logger.error(f"Error calculating term confidence: {e}")
            return 0.5
    
    def _extract_categories(self, matched_terms: List[Dict]) -> List[str]:
        """Extract phenotype categories from matched terms."""
        categories = set()
        
        for term in matched_terms:
            hpo_id = term['hpo_id']
            if hpo_id in self.hpo_data:
                category = self.hpo_data[hpo_id].get('category')
                if category:
                    categories.add(category)
        
        return list(categories)
    
    def _get_related_conditions(self, matched_terms: List[Dict]) -> List[str]:
        """Get related medical conditions based on matched HPO terms."""
        # Mapping of HPO categories to common related conditions
        condition_mappings = {
            'cardiovascular': [
                'Coronary artery disease', 'Heart failure', 'Arrhythmia', 
                'Myocardial infarction', 'Hypertension'
            ],
            'respiratory': [
                'Asthma', 'COPD', 'Pneumonia', 'Pulmonary embolism', 
                'Bronchitis'
            ],
            'neurological': [
                'Migraine', 'Epilepsy', 'Stroke', 'Tension headache', 
                'Vertigo'
            ],
            'gastrointestinal': [
                'Gastroenteritis', 'GERD', 'IBS', 'Appendicitis', 
                'Peptic ulcer'
            ],
            'general': [
                'Viral infection', 'Bacterial infection', 'Dehydration', 
                'Anemia', 'Thyroid disorder'
            ],
            'musculoskeletal': [
                'Arthritis', 'Fibromyalgia', 'Muscle strain', 
                'Osteoporosis', 'Rheumatoid arthritis'
            ],
            'psychiatric': [
                'Generalized anxiety disorder', 'Major depression', 
                'Panic disorder', 'PTSD', 'Bipolar disorder'
            ]
        }
        
        related_conditions = set()
        categories = self._extract_categories(matched_terms)
        
        for category in categories:
            if category in condition_mappings:
                related_conditions.update(condition_mappings[category][:3])  # Top 3 per category
        
        return list(related_conditions)
    
    def get_status(self) -> Dict[str, Any]:
        """Get service status information."""
        return {
            "service": "HPO",
            "is_ready": self.is_ready(),
            "total_terms": len(self.term_mappings),
            "categories": list(set(data.get('category', 'unknown') for data in self.term_mappings.values())),
            "api_base_url": self.api_base_url,
            "last_check": datetime.now().isoformat()
        }
    
    def search_hpo_term(self, query: str) -> List[Dict[str, Any]]:
        """
        Search for HPO terms by query.
        
        Args:
            query: Search query
            
        Returns:
            List of matching HPO terms
        """
        try:
            results = []
            query_lower = query.lower()
            
            for term, data in self.term_mappings.items():
                if query_lower in term.lower() or query_lower in data['label'].lower():
                    results.append({
                        "hpo_id": data['hpo_id'],
                        "label": data['label'],
                        "synonym": term,
                        "category": data['category']
                    })
            
            return results
            
        except Exception as e:
            logger.error(f"Error searching HPO terms: {e}")
            return []
    
    def get_term_details(self, hpo_id: str) -> Optional[Dict[str, Any]]:
        """
        Get detailed information about an HPO term.
        
        Args:
            hpo_id: HPO term identifier
            
        Returns:
            Term details or None if not found
        """
        try:
            if hpo_id in self.hpo_data:
                return self.hpo_data[hpo_id]
            return None
            
        except Exception as e:
            logger.error(f"Error getting term details: {e}")
            return None
    
    def validate_phenotype_description(self, description: str) -> Dict[str, Any]:
        """
        Validate if a clinical description contains recognizable phenotypes.
        
        Args:
            description: Clinical description to validate
            
        Returns:
            Validation results
        """
        try:
            matched_terms = self._find_matching_terms(description)
            
            has_phenotypes = len(matched_terms) > 0
            confidence_scores = [term['confidence'] for term in matched_terms]
            avg_confidence = sum(confidence_scores) / len(confidence_scores) if confidence_scores else 0
            
            return {
                "is_valid": has_phenotypes,
                "phenotype_count": len(matched_terms),
                "average_confidence": avg_confidence,
                "matched_terms": [term['label'] for term in matched_terms[:5]],
                "suggestions": self._get_validation_suggestions(description, matched_terms)
            }
            
        except Exception as e:
            logger.error(f"Error validating phenotype description: {e}")
            return {
                "is_valid": False,
                "error": str(e)
            }
    
    def _get_validation_suggestions(self, description: str, matched_terms: List[Dict]) -> List[str]:
        """Get suggestions for improving phenotype description."""
        suggestions = []
        
        if not matched_terms:
            suggestions.append("Consider adding more specific medical terminology")
            suggestions.append("Include symptom details like onset, duration, and severity")
        
        if len(matched_terms) < 2:
            suggestions.append("Provide additional symptoms or associated findings")
        
        # Check for temporal information
        temporal_words = ['since', 'for', 'ago', 'yesterday', 'chronic', 'acute']
        if not any(word in description.lower() for word in temporal_words):
            suggestions.append("Add temporal information (when symptoms started)")
        
        # Check for severity information
        severity_words = ['mild', 'moderate', 'severe', 'scale', '/10']
        if not any(word in description.lower() for word in severity_words):
            suggestions.append("Include severity assessment")
        
        return suggestions
