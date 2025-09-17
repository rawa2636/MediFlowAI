import { apiRequest } from './queryClient';

export interface PatientData {
  nationalId: string;
  fullName: string;
  age: number;
  gender: string;
  phoneNumber?: string;
  address?: string;
}

export interface MedicalCaseData {
  patientId: string;
  nurseId: string;
  doctorId?: string;
  status?: string;
  priority?: string;
  chiefComplaint?: string;
  currentStep?: string;
  workflowData?: Record<string, any>;
  aiAnalysis?: Record<string, any>;
}

export interface ChatMessageData {
  caseId: string;
  sender: 'patient' | 'ai' | 'nurse';
  message: string;
  messageType?: string;
  aiAnalysis?: Record<string, any>;
}

// Patient API
export const patientApi = {
  create: async (data: PatientData) => {
    const response = await apiRequest('POST', '/api/patients', data);
    return response.json();
  },

  getById: async (id: string) => {
    const response = await apiRequest('GET', `/api/patients/${id}`);
    return response.json();
  },

  getByNationalId: async (nationalId: string) => {
    const response = await apiRequest('GET', `/api/patients/national-id/${nationalId}`);
    return response.json();
  },
};

// Medical Cases API
export const medicalCaseApi = {
  create: async (data: MedicalCaseData) => {
    const response = await apiRequest('POST', '/api/medical-cases', data);
    return response.json();
  },

  getById: async (id: string) => {
    const response = await apiRequest('GET', `/api/medical-cases/${id}`);
    return response.json();
  },

  getByNurse: async (nurseId: string) => {
    const response = await apiRequest('GET', `/api/medical-cases/nurse/${nurseId}`);
    return response.json();
  },

  getActive: async () => {
    const response = await apiRequest('GET', '/api/medical-cases');
    return response.json();
  },

  update: async (id: string, updates: Partial<MedicalCaseData>) => {
    const response = await apiRequest('PATCH', `/api/medical-cases/${id}`, updates);
    return response.json();
  },
};

// Chat API
export const chatApi = {
  getMessages: async (caseId: string) => {
    const response = await apiRequest('GET', `/api/chat/${caseId}`);
    return response.json();
  },

  sendMessage: async (data: ChatMessageData) => {
    const response = await apiRequest('POST', '/api/chat', data);
    return response.json();
  },
};

// Medical Analysis API
export const analysisApi = {
  getAnalysis: async (caseId: string) => {
    const response = await apiRequest('GET', `/api/analysis/${caseId}`);
    return response.json();
  },

  createAnalysis: async (data: any) => {
    const response = await apiRequest('POST', '/api/analysis', data);
    return response.json();
  },
};

// Reports API
export const reportsApi = {
  generateReport: async (caseId: string) => {
    const response = await apiRequest('POST', `/api/reports/generate/${caseId}`);
    return response.json();
  },
};

// Medical workflow utilities
export const medicalWorkflow = {
  getNextStep: (currentStep: string): string => {
    const steps = [
      'chief_complaint', 'hpi', 'ros', 'pmh', 
      'family', 'social', 'medications', 'allergies'
    ];
    const currentIndex = steps.indexOf(currentStep);
    return currentIndex < steps.length - 1 ? steps[currentIndex + 1] : steps[steps.length - 1];
  },

  isStepCompleted: (step: string, currentStep: string): boolean => {
    const steps = [
      'chief_complaint', 'hpi', 'ros', 'pmh', 
      'family', 'social', 'medications', 'allergies'
    ];
    return steps.indexOf(step) < steps.indexOf(currentStep);
  },

  getStepProgress: (currentStep: string): number => {
    const steps = [
      'chief_complaint', 'hpi', 'ros', 'pmh', 
      'family', 'social', 'medications', 'allergies'
    ];
    const currentIndex = steps.indexOf(currentStep);
    return ((currentIndex + 1) / steps.length) * 100;
  },
};
