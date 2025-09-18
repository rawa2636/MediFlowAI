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
    const prompt = `
You are an expert medical doctor and specialist. Please prepare a comprehensive and detailed medical report in English only based on the following data:

Patient Information:
- Name: ${caseData.patient?.fullName || 'Not specified'}
- Age: ${caseData.patient?.age || 'Not specified'} years
- Gender: ${caseData.patient?.gender === 'male' ? 'Male' : caseData.patient?.gender === 'female' ? 'Female' : 'Not specified'}
- National ID: ${caseData.patient?.nationalId || 'Not specified'}

Medical Case Data:
- Case ID: ${caseData.case?.id || 'Not specified'}
- Chief Complaint: ${caseData.case?.chiefComplaint || 'Not specified'}
- Priority Level: ${caseData.case?.priority === 'high' ? 'High' : caseData.case?.priority === 'medium' ? 'Medium' : caseData.case?.priority === 'low' ? 'Low' : 'Medium'}
- Current Assessment Stage: ${caseData.case?.currentStep || 'Not specified'}

Medical Conversation Log:
${caseData.messages?.map((msg: any) => `${msg.sender === 'patient' ? 'Patient' : msg.sender === 'ai' ? 'AI Assistant' : 'Nurse'}: ${msg.message}`).join('\n') || 'No recorded conversations'}

Attached Medical Analysis:
${caseData.analysis?.length > 0 ? JSON.stringify(caseData.analysis, null, 2) : 'No analysis available'}

Please prepare a detailed medical report in English that includes the following sections:

1. Patient Demographics and Basic Information
2. Chief Complaint
3. History of Present Illness (HPI)
4. Initial Clinical Assessment
5. Provisional Diagnosis and Differential Diagnosis
6. Treatment Recommendations and Management Plan
7. Risk Level and Required Actions
8. Additional Medical Notes and Observations

The report should be:
- Written entirely in professional English
- Medically comprehensive and detailed
- Include thorough case analysis
- Contain clear and specific recommendations
- Follow standard medical documentation format

Report Date: ${new Date().toLocaleDateString('en-US', { 
  year: 'numeric', 
  month: 'long', 
  day: 'numeric',
  weekday: 'long'
})}
`;

    const result = await ai.models.generateContent({
      model: "gemini-2.5-pro",
      contents: prompt,
    });
    const response = await result.response;
    const reportText = response.text();

    console.log('Generated report:', reportText);

    return reportText;
  } catch (error) {
    console.error('Error generating medical report:', error);
    throw new Error('فشل في إنشاء التقرير الطبي');
  }
}