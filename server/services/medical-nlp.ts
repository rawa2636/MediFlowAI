import fetch from 'node-fetch';

const PYTHON_SERVICES_BASE_URL = process.env.PYTHON_SERVICES_URL || 'http://localhost:8001';

export interface Med7Result {
  entities: Array<{
    text: string;
    label: string;
    start: number;
    end: number;
  }>;
  medications: Array<{
    drug?: string;
    route?: string;
    frequency?: string;
    dosage?: string;
    strength?: string;
    form?: string;
    duration?: string;
  }>;
}

export interface ClinicalBERTResult {
  concepts: string[];
  confidence: number;
  clinical_context: string;
  suggested_followup: string[];
}

export interface HPOResult {
  matched_terms: Array<{
    hpo_id: string;
    label: string;
    confidence: number;
    definition?: string;
  }>;
  phenotype_categories: string[];
  related_conditions: string[];
}

export async function analyzeMedications(text: string): Promise<Med7Result> {
  try {
    const response = await fetch(`${PYTHON_SERVICES_BASE_URL}/med7/analyze`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ text }),
    });

    if (!response.ok) {
      throw new Error(`Med7 service error: ${response.statusText}`);
    }

    const result = await response.json() as Med7Result;
    return result;
  } catch (error) {
    console.error('Med7 analysis error:', error);
    return {
      entities: [],
      medications: []
    };
  }
}

export async function analyzeClinicalText(text: string): Promise<ClinicalBERTResult> {
  try {
    const response = await fetch(`${PYTHON_SERVICES_BASE_URL}/clinical-bert/analyze`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ text }),
    });

    if (!response.ok) {
      throw new Error(`ClinicalBERT service error: ${response.statusText}`);
    }

    const result = await response.json() as ClinicalBERTResult;
    return result;
  } catch (error) {
    console.error('ClinicalBERT analysis error:', error);
    return {
      concepts: [],
      confidence: 0,
      clinical_context: '',
      suggested_followup: []
    };
  }
}

export async function classifyPhenotypes(text: string): Promise<HPOResult> {
  try {
    const response = await fetch(`${PYTHON_SERVICES_BASE_URL}/hpo/classify`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ text }),
    });

    if (!response.ok) {
      throw new Error(`HPO service error: ${response.statusText}`);
    }

    const result = await response.json() as HPOResult;
    return result;
  } catch (error) {
    console.error('HPO classification error:', error);
    return {
      matched_terms: [],
      phenotype_categories: [],
      related_conditions: []
    };
  }
}

export async function performCompleteAnalysis(text: string) {
  try {
    const [med7Result, clinicalBertResult, hpoResult] = await Promise.all([
      analyzeMedications(text),
      analyzeClinicalText(text),
      classifyPhenotypes(text)
    ]);

    return {
      med7: med7Result,
      clinicalBert: clinicalBertResult,
      hpo: hpoResult,
      timestamp: new Date().toISOString()
    };
  } catch (error) {
    console.error('Complete analysis error:', error);
    throw error;
  }
}
