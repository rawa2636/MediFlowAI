import type { Express } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { generateMedicalDialogue, generateMedicalReport } from "./services/gemini";
import { performCompleteAnalysis } from "./services/medical-nlp";
import { 
  insertPatientSchema, 
  insertMedicalCaseSchema, 
  insertChatMessageSchema,
  insertMedicalAnalysisSchema,
  updateMedicalCaseSchema
} from "@shared/schema";

export async function registerRoutes(app: Express): Promise<Server> {
  
  // Patient endpoints
  app.post("/api/patients", async (req, res) => {
    try {
      const validatedData = insertPatientSchema.parse(req.body);
      const patient = await storage.createPatient(validatedData);
      res.json(patient);
    } catch (error) {
      res.status(400).json({ message: "فشل في إنشاء ملف المريض" });
    }
  });

  app.get("/api/patients/:id", async (req, res) => {
    try {
      const patient = await storage.getPatient(req.params.id);
      if (!patient) {
        return res.status(404).json({ message: "المريض غير موجود" });
      }
      res.json(patient);
    } catch (error) {
      res.status(500).json({ message: "خطأ في استرجاع بيانات المريض" });
    }
  });

  app.get("/api/patients/national-id/:nationalId", async (req, res) => {
    try {
      const patient = await storage.getPatientByNationalId(req.params.nationalId);
      if (!patient) {
        return res.status(404).json({ message: "المريض غير موجود" });
      }
      res.json(patient);
    } catch (error) {
      res.status(500).json({ message: "خطأ في البحث عن المريض" });
    }
  });

  // Medical cases endpoints
  app.post("/api/medical-cases", async (req, res) => {
    try {
      const validatedData = insertMedicalCaseSchema.parse(req.body);
      const medicalCase = await storage.createMedicalCase(validatedData);
      res.json(medicalCase);
    } catch (error) {
      res.status(400).json({ message: "فشل في إنشاء الحالة الطبية" });
    }
  });

  app.get("/api/medical-cases/:id", async (req, res) => {
    try {
      const medicalCase = await storage.getMedicalCase(req.params.id);
      if (!medicalCase) {
        return res.status(404).json({ message: "الحالة الطبية غير موجودة" });
      }
      res.json(medicalCase);
    } catch (error) {
      res.status(500).json({ message: "خطأ في استرجاع الحالة الطبية" });
    }
  });

  app.get("/api/medical-cases/nurse/:nurseId", async (req, res) => {
    try {
      const cases = await storage.getMedicalCasesByNurse(req.params.nurseId);
      res.json(cases);
    } catch (error) {
      res.status(500).json({ message: "خطأ في استرجاع حالات الممرض" });
    }
  });

  app.get("/api/medical-cases", async (req, res) => {
    try {
      const cases = await storage.getActiveMedicalCases();
      res.json(cases);
    } catch (error) {
      res.status(500).json({ message: "خطأ في استرجاع الحالات النشطة" });
    }
  });

  app.patch("/api/medical-cases/:id", async (req, res) => {
    try {
      const validatedUpdates = updateMedicalCaseSchema.parse(req.body);
      const medicalCase = await storage.updateMedicalCase(req.params.id, validatedUpdates);
      res.json(medicalCase);
    } catch (error) {
      res.status(400).json({ message: "فشل في تحديث الحالة الطبية" });
    }
  });

  // Chat messages endpoints
  app.get("/api/chat/:caseId", async (req, res) => {
    try {
      const messages = await storage.getChatMessages(req.params.caseId);
      res.json(messages);
    } catch (error) {
      res.status(500).json({ message: "خطأ في استرجاع الرسائل" });
    }
  });

  app.post("/api/chat", async (req, res) => {
    try {
      const validatedData = insertChatMessageSchema.parse(req.body);
      
      // Save patient message
      const message = await storage.createChatMessage(validatedData);
      
      // If it's a patient message, generate AI response
      if (validatedData.sender === 'patient') {
        // Get case context
        const medicalCase = await storage.getMedicalCase(validatedData.caseId);
        const patient = medicalCase ? await storage.getPatient(medicalCase.patientId) : null;
        const conversationHistory = await storage.getChatMessages(validatedData.caseId);
        
        if (medicalCase && patient) {
          const context = {
            currentStep: medicalCase.currentStep,
            patientAge: patient.age,
            gender: patient.gender,
            chiefComplaint: medicalCase.chiefComplaint || undefined,
            conversationHistory: conversationHistory.map(msg => ({
              role: msg.sender,
              message: msg.message
            })),
            workflowData: medicalCase.workflowData as Record<string, any>
          };

          // Generate AI response using Gemini
          const aiResponse = await generateMedicalDialogue(validatedData.message, context);
          
          // Save AI response
          const aiMessage = await storage.createChatMessage({
            caseId: validatedData.caseId,
            sender: 'ai',
            message: aiResponse.response,
            messageType: 'text',
            aiAnalysis: aiResponse as any
          });

          // Update medical case with new workflow step and data
          await storage.updateMedicalCase(validatedData.caseId, {
            currentStep: aiResponse.workflowStep,
            workflowData: {
              ...medicalCase.workflowData as any,
              extractedSymptoms: [
                ...(medicalCase.workflowData as any)?.extractedSymptoms || [],
                ...aiResponse.extractedSymptoms
              ],
              lastUpdate: new Date().toISOString()
            },
            priority: aiResponse.urgencyLevel
          });

          // Perform NLP analysis on patient message
          try {
            const analysisResult = await performCompleteAnalysis(validatedData.message);
            await storage.createMedicalAnalysis({
              caseId: validatedData.caseId,
              analysisType: 'complete',
              analysisResult,
              confidence: Math.round(analysisResult.clinicalBert.confidence * 100)
            });
          } catch (analysisError) {
            console.error('NLP analysis failed:', analysisError);
          }

          res.json({ message, aiResponse: aiMessage });
        } else {
          res.json({ message });
        }
      } else {
        res.json({ message });
      }
    } catch (error) {
      res.status(400).json({ message: "فشل في إرسال الرسالة" });
    }
  });

  // Medical analysis endpoints
  app.get("/api/analysis/:caseId", async (req, res) => {
    try {
      const analysis = await storage.getMedicalAnalysis(req.params.caseId);
      res.json(analysis);
    } catch (error) {
      res.status(500).json({ message: "خطأ في استرجاع التحليل الطبي" });
    }
  });

  app.post("/api/analysis", async (req, res) => {
    try {
      const validatedData = insertMedicalAnalysisSchema.parse(req.body);
      const analysis = await storage.createMedicalAnalysis(validatedData);
      res.json(analysis);
    } catch (error) {
      res.status(400).json({ message: "فشل في حفظ التحليل الطبي" });
    }
  });

  // Generate medical report
  app.post("/api/reports/generate/:caseId", async (req, res) => {
    try {
      const medicalCase = await storage.getMedicalCase(req.params.caseId);
      if (!medicalCase) {
        return res.status(404).json({ message: "الحالة الطبية غير موجودة" });
      }

      const patient = await storage.getPatient(medicalCase.patientId);
      const messages = await storage.getChatMessages(req.params.caseId);
      const analysis = await storage.getMedicalAnalysis(req.params.caseId);

      const caseData = {
        case: medicalCase,
        patient: patient,
        messages: messages,
        analysis: analysis,
        timestamp: new Date().toISOString()
      };

      const report = await generateMedicalReport(caseData);
      res.json({ 
        success: true, 
        report: report,
        caseId: req.params.caseId 
      });
    } catch (error) {
      console.error('Report generation error:', error);
      res.status(500).json({ message: "فشل في إنشاء التقرير الطبي" });
    }
  });calCase,
        patient,
        messages,
        analysis
      };

      const report = await generateMedicalReport(caseData);
      res.json({ report });
    } catch (error) {
      res.status(500).json({ message: "فشل في إنشاء التقرير الطبي" });
    }
  });

  const httpServer = createServer(app);
  return httpServer;
}
