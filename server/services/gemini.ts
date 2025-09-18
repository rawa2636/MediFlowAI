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
أنت طبيب خبير ومتخصص. المطلوب منك إعداد تقرير طبي شامل ومفصل باللغة العربية فقط بناءً على البيانات التالية:

معلومات المريض:
- الاسم: ${caseData.patient?.fullName || 'غير محدد'}
- العمر: ${caseData.patient?.age || 'غير محدد'} سنة
- الجنس: ${caseData.patient?.gender === 'male' ? 'ذكر' : caseData.patient?.gender === 'female' ? 'أنثى' : 'غير محدد'}
- رقم الهوية: ${caseData.patient?.nationalId || 'غير محدد'}

بيانات الحالة الطبية:
- رقم الحالة: ${caseData.case?.id || 'غير محدد'}
- الشكوى الرئيسية: ${caseData.case?.chiefComplaint || 'غير محددة'}
- مستوى الأولوية: ${caseData.case?.priority === 'high' ? 'عالي' : caseData.case?.priority === 'medium' ? 'متوسط' : caseData.case?.priority === 'low' ? 'منخفض' : 'متوسط'}
- مرحلة التقييم الحالية: ${caseData.case?.currentStep || 'غير محددة'}

سجل المحادثة الطبية:
${caseData.messages?.map((msg: any) => `${msg.sender === 'patient' ? 'المريض' : msg.sender === 'ai' ? 'المساعد الطبي' : 'الممرض'}: ${msg.message}`).join('\n') || 'لا توجد محادثات مسجلة'}

التحليل الطبي المرفق:
${caseData.analysis?.length > 0 ? JSON.stringify(caseData.analysis, null, 2) : 'لا يوجد تحليل متاح'}

الرجاء إعداد تقرير طبي مفصل باللغة العربية يتضمن الأقسام التالية:

1. المعلومات الأساسية للمريض
2. الشكوى الرئيسية (Chief Complaint)
3. تاريخ المرض الحالي (History of Present Illness) 
4. التقييم الإكلينيكي الأولي
5. التشخيص المبدئي والتشخيص التفريقي
6. التوصيات والخطة العلاجية
7. مستوى الخطورة والإجراءات المطلوبة
8. ملاحظات طبية إضافية

يجب أن يكون التقرير:
- مكتوباً بالعربية الفصحى بالكامل
- مهنياً ومفصلاً طبياً
- يحتوي على تحليل شامل للحالة
- يتضمن توصيات واضحة ومحددة

تاريخ التقرير: ${new Date().toLocaleDateString('ar-SA', { 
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