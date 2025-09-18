import { GoogleGenAI } from "@google/genai";

const ai = new GoogleGenAI({ 
  apiKey: process.env.GEMINI_API_KEY || process.env.GOOGLE_AI_API_KEY || "" 
});

export interface MedicalDialogueResponse {
  response: string;
  suggestedQuestions: string[];
  workflowStep: string;
  nextSteps: string[];
  urgencyLevel: "low" | "medium" | "high" | "urgent";
  extractedSymptoms: string[];
}

export interface MedicalContext {
  currentStep: string;
  patientAge: number;
  gender: string;
  chiefComplaint?: string;
  conversationHistory: Array<{ role: string; message: string }>;
  workflowData: Record<string, any>;
}

export async function generateMedicalDialogue(
  patientMessage: string, 
  context: MedicalContext
): Promise<MedicalDialogueResponse> {
  try {
    const systemPrompt = `أنت مساعد طبي ذكي متقدم تعمل في نظام طبي لعام 2025. مهمتك إدارة الحوار بين المريض والممرض وفقاً للبروتوكولات الطبية المعتمدة.

السياق الطبي:
- الخطوة الحالية: ${context.currentStep}
- العمر: ${context.patientAge} سنة
- الجنس: ${context.gender}
- الشكوى الرئيسية: ${context.chiefComplaint || "لم تحدد بعد"}

تسلسل التقييم الطبي المطلوب:
1. Chief Complaint (الشكوى الرئيسية)
2. HPI - History of Present Illness (تاريخ المرض الحالي)
3. ROS - Review of Systems (مراجعة الأجهزة)
4. PMH - Past Medical History (التاريخ المرضي السابق)
5. Family History (التاريخ العائلي)
6. Social History (التاريخ الاجتماعي)
7. Medications (الأدوية)
8. Allergies (الحساسية)

تعليمات مهمة:
- تحدث باللغة العربية مع المريض
- اطرح أسئلة محددة وواضحة
- اقترح أسئلة للممرض حسب الخطوة الحالية
- قيم مستوى الأولوية الطبية
- استخرج الأعراض المذكورة

الرد يجب أن يكون في JSON format مع المفاتيح التالية:
{
  "response": "الرد للمريض باللغة العربية",
  "suggestedQuestions": ["أسئلة مقترحة للممرض"],
  "workflowStep": "الخطوة الحالية أو التالية", 
  "nextSteps": ["الخطوات التالية المطلوبة"],
  "urgencyLevel": "مستوى الأولوية",
  "extractedSymptoms": ["الأعراض المستخرجة من الرسالة"]
}`;

    const conversationContext = context.conversationHistory
      .map(msg => `${msg.role}: ${msg.message}`)
      .join("\n");

    const prompt = `${conversationContext}\nمريض: ${patientMessage}`;

    const response = await ai.models.generateContent({
      model: "gemini-2.5-pro",
      config: {
        systemInstruction: systemPrompt,
        responseMimeType: "application/json",
        responseSchema: {
          type: "object",
          properties: {
            response: { type: "string" },
            suggestedQuestions: { 
              type: "array", 
              items: { type: "string" } 
            },
            workflowStep: { type: "string" },
            nextSteps: { 
              type: "array", 
              items: { type: "string" } 
            },
            urgencyLevel: { 
              type: "string", 
              enum: ["low", "medium", "high", "urgent"] 
            },
            extractedSymptoms: { 
              type: "array", 
              items: { type: "string" } 
            }
          },
          required: ["response", "suggestedQuestions", "workflowStep", "nextSteps", "urgencyLevel", "extractedSymptoms"]
        }
      },
      contents: prompt,
    });

    const rawJson = response.text;
    if (rawJson) {
      const data: MedicalDialogueResponse = JSON.parse(rawJson);
      return data;
    } else {
      throw new Error("Empty response from Gemini");
    }
  } catch (error) {
    console.error("Gemini API error:", error);
    // Fallback response in case of API failure
    return {
      response: "عذراً، حدث خطأ تقني. يرجى إعادة المحاولة أو التواصل مع الممرض.",
      suggestedQuestions: ["يرجى إعادة طرح السؤال على المريض"],
      workflowStep: context.currentStep,
      nextSteps: ["إعادة المحاولة", "التواصل مع الدعم التقني"],
      urgencyLevel: "medium",
      extractedSymptoms: []
    };
  }
}

export async function generateMedicalReport(caseData: any): Promise<string> {
  try {
    const systemPrompt = `You are an expert physician specializing in writing medical reports. Write a comprehensive medical report in ENGLISH based on the provided data.

The report should include:
1. Basic patient information
2. Chief complaint
3. History of present illness
4. Intelligent analysis results
5. Medical recommendations
6. Priority level and required follow-up

The report must be professional, detailed, and appropriate for medical use. Write everything in English only.`;

    const prompt = `بيانات الحالة الطبية: ${JSON.stringify(caseData, null, 2)}`;

    const response = await ai.models.generateContent({
      model: "gemini-2.5-pro",
      config: {
        systemInstruction: systemPrompt,
      },
      contents: prompt,
    });

    return response.text || "لم يتم إنشاء التقرير بنجاح";
  } catch (error) {
    console.error("Error generating medical report:", error);
    throw new Error("فشل في إنشاء التقرير الطبي");
  }
}
