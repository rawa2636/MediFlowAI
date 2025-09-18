import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogDescription } from "@/components/ui/dialog";
import { useState } from "react";

interface NurseDashboardProps {
  currentCase: any;
  patient: any;
  caseId: string | null;
}

const WORKFLOW_GUIDANCE = {
  chief_complaint: {
    title: "الشكوى الرئيسية",
    description: "اسأل عن السبب الرئيسي لزيارة المستشفى",
    questions: [
      "ما الذي أتى بك إلى المستشفى اليوم؟",
      "ما هي شكواك الرئيسية؟",
      "متى بدأت هذه الأعراض؟",
      "هل هذه أول مرة تشعر بهذا؟"
    ]
  },
  hpi: {
    title: "تاريخ المرض الحالي (HPI)",
    description: "اسأل عن تفاصيل الأعراض الحالية:",
    questions: [
      "متى بدأ الألم؟ (Onset)",
      "كم يستمر؟ (Duration)",
      "طبيعة الألم؟ (Character)",
      "أين يقع؟ (Location)",
      "هل ينتشر؟ (Radiation)",
      "شدة الألم من 1-10؟ (Severity)",
      "ما يزيد/يقلل الألم؟"
    ]
  },
  ros: {
    title: "مراجعة الأجهزة (ROS)",
    description: "اسأل عن أعراض الأجهزة المختلفة:",
    questions: [
      "هل تشعر بأي أعراض في الجهاز التنفسي؟",
      "هل لديك أعراض في الجهاز الهضمي؟",
      "هل تشعر بصداع أو دوخة؟",
      "هل لديك مشاكل في النوم؟"
    ]
  },
  pmh: {
    title: "التاريخ المرضي السابق (PMH)",
    description: "اسأل عن الأمراض والعمليات السابقة:",
    questions: [
      "هل لديك أمراض مزمنة؟",
      "هل أجريت عمليات جراحية سابقة؟",
      "هل دخلت المستشفى من قبل؟",
      "هل لديك مشاكل في القلب أو السكري؟"
    ]
  },
  family: {
    title: "التاريخ العائلي",
    description: "اسأل عن الأمراض الوراثية:",
    questions: [
      "هل لدى العائلة أمراض وراثية؟",
      "هل يوجد أمراض قلب في العائلة؟",
      "هل يوجد سكري أو ضغط في العائلة؟",
      "هل توفي أحد من العائلة بسبب أمراض معينة؟"
    ]
  },
  social: {
    title: "التاريخ الاجتماعي",
    description: "اسأل عن نمط الحياة:",
    questions: [
      "هل تدخن؟",
      "هل تشرب الكحول؟",
      "ما طبيعة عملك؟",
      "هل سافرت أخيراً؟"
    ]
  },
  medications: {
    title: "الأدوية",
    description: "اسأل عن الأدوية الحالية:",
    questions: [
      "ما الأدوية التي تتناولها حالياً؟",
      "ما الجرعات؟",
      "منذ متى تتناول هذه الأدوية؟",
      "هل تتناول أدوية بدون وصفة؟"
    ]
  },
  allergies: {
    title: "الحساسية",
    description: "اسأل عن أي حساسية:",
    questions: [
      "هل لديك حساسية من أي أدوية؟",
      "هل لديك حساسية من الطعام؟",
      "هل تعرضت لتفاعلات دوائية سابقة؟",
      "هل لديك حساسية من مواد معينة؟"
    ]
  }
};

export default function NurseDashboard({ currentCase, patient, caseId }: NurseDashboardProps) {
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const [newMessage, setNewMessage] = useState("");
  const [showReportModal, setShowReportModal] = useState(false);
  const [generatedReport, setGeneratedReport] = useState("");

  // Send suggested question mutation
  const sendQuestionMutation = useMutation({
    mutationFn: async (question: string) => {
      if (!caseId) throw new Error("No active case");

      const response = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          caseId,
          sender: "nurse",
          message: question,
          messageType: "suggestion",
        }),
      });

      if (!response.ok) {
        throw new Error("فشل في إرسال السؤال");
      }

      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/chat", caseId] });
      toast({
        title: "تم إرسال السؤال",
        description: "تم إضافة السؤال للمحادثة",
      });
    },
    onError: (error: Error) => {
      toast({
        title: "خطأ في الإرسال",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  // Generate report mutation
  const generateReportMutation = useMutation({
    mutationFn: async () => {
      if (!caseId) throw new Error("No active case");

      const response = await fetch(`/api/reports/generate/${caseId}`, {
        method: "POST",
      });

      if (!response.ok) {
        throw new Error("فشل في إنشاء التقرير");
      }

      return response.json();
    },
    onSuccess: (data) => {
      toast({
        title: "تم إنشاء التقرير",
        description: "تم إنشاء التقرير الطبي بنجاح",
      });
      setGeneratedReport(data.report);
      setShowReportModal(true);
    },
    onError: (error: Error) => {
      toast({
        title: "خطأ في إنشاء التقرير",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  // Update case status mutation
  const updateCaseStatusMutation = useMutation({
    mutationFn: async (updates: any) => {
      if (!caseId) throw new Error("No active case");

      const response = await fetch(`/api/medical-cases/${caseId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(updates),
      });

      if (!response.ok) {
        throw new Error("فشل في تحديث الحالة");
      }

      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/medical-cases", caseId] });
      toast({
        title: "تم تحديث الحالة",
        description: "تم تحديث حالة المريض بنجاح",
      });
    },
    onError: (error: Error) => {
      toast({
        title: "خطأ في التحديث",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const currentStep = currentCase?.currentStep || 'chief_complaint';
  const guidance = WORKFLOW_GUIDANCE[currentStep as keyof typeof WORKFLOW_GUIDANCE];

  const handleSendQuestion = (question: string) => {
    sendQuestionMutation.mutate(question);
  };

  const handleMarkUrgent = () => {
    updateCaseStatusMutation.mutate({ priority: 'urgent', status: 'urgent' });
  };

  const handleSaveSession = () => {
    updateCaseStatusMutation.mutate({
      status: 'under_review',
      workflowData: {
        ...currentCase?.workflowData,
        lastSaved: new Date().toISOString()
      }
    });
  };

  if (!caseId) {
    return (
      <div className="space-y-6">
        <Card className="medical-card">
          <CardContent className="p-6 text-center">
            <div className="py-8">
              <i className="fas fa-user-nurse text-4xl text-muted-foreground mb-4"></i>
              <h3 className="text-lg font-semibold text-foreground mb-2">لا توجد حالة نشطة</h3>
              <p className="text-muted-foreground">اختر حالة للبدء في المساعدة</p>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Nurse Assistant Panel */}
      <Card className="medical-card">
        <CardHeader>
          <h3 className="font-semibold text-lg text-primary" data-testid="heading-nurse-assistant">
            <i className="fas fa-user-nurse ml-2"></i>
            مساعد التمريض
          </h3>
        </CardHeader>

        <CardContent>
          {/* Current Step Guidance */}
          <div className="bg-green-50 border border-green-200 rounded-lg p-4 mb-4">
            <h4 className="font-semibold text-green-800 mb-2" data-testid="text-current-step">
              <i className="fas fa-lightbulb ml-1"></i>
              الخطوة الحالية: {guidance?.title}
            </h4>
            <p className="text-sm text-green-700 mb-3" data-testid="text-step-description">
              {guidance?.description}
            </p>
          </div>

          {/* Suggested Questions */}
          <div className="border border-border rounded-lg p-4">
            <h4 className="font-semibold mb-3" data-testid="heading-suggested-questions">الأسئلة المقترحة:</h4>
            <div className="space-y-2">
              {guidance?.questions.slice(0, 4).map((question, index) => (
                <Button
                  key={index}
                  variant="outline"
                  size="sm"
                  className="w-full text-right justify-start h-auto py-2 px-3"
                  onClick={() => handleSendQuestion(question)}
                  disabled={sendQuestionMutation.isPending}
                  data-testid={`button-suggested-question-${index}`}
                >
                  {question}
                </Button>
              ))}
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Patient Summary */}
      <Card className="medical-card">
        <CardHeader>
          <h3 className="font-semibold text-primary" data-testid="heading-patient-summary">ملخص الحالة</h3>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            <div>
              <p className="text-sm font-medium text-muted-foreground">Chief Complaint</p>
              <p className="text-sm" data-testid="text-chief-complaint">
                {currentCase?.chiefComplaint || 'لم تحدد بعد'}
              </p>
            </div>

            <div>
              <p className="text-sm font-medium text-muted-foreground">الأعراض المرتبطة</p>
              <div className="flex flex-wrap gap-1 mt-1">
                {currentCase?.workflowData?.extractedSymptoms?.length > 0 ? (
                  currentCase.workflowData.extractedSymptoms.map((symptom: string, index: number) => (
                    <Badge key={index} variant="secondary" className="text-xs" data-testid={`badge-symptom-${index}`}>
                      {symptom}
                    </Badge>
                  ))
                ) : (
                  <span className="text-sm text-muted-foreground">لا توجد أعراض مسجلة</span>
                )}
              </div>
            </div>

            <div>
              <p className="text-sm font-medium text-muted-foreground">مستوى الأولوية</p>
              <div className="flex items-center mt-1">
                <div className={`w-3 h-3 rounded-full ml-2 ${
                  currentCase?.priority === 'urgent' ? 'bg-red-500' :
                  currentCase?.priority === 'high' ? 'bg-orange-500' :
                  currentCase?.priority === 'medium' ? 'bg-yellow-500' : 'bg-green-500'
                }`}></div>
                <span className={`text-sm font-medium ${
                  currentCase?.priority === 'urgent' ? 'text-red-700' :
                  currentCase?.priority === 'high' ? 'text-orange-700' :
                  currentCase?.priority === 'medium' ? 'text-yellow-700' : 'text-green-700'
                }`} data-testid="text-priority-level">
                  {currentCase?.priority === 'urgent' ? 'عاجل' :
                   currentCase?.priority === 'high' ? 'عالية' :
                   currentCase?.priority === 'medium' ? 'متوسطة' : 'منخفضة'}
                </span>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Quick Actions */}
      <Card className="medical-card">
        <CardHeader>
          <h3 className="font-semibold text-primary" data-testid="heading-quick-actions">إجراءات سريعة</h3>
        </CardHeader>
        <CardContent>
          <div className="space-y-3">
            <Button
              className="w-full"
              onClick={handleSaveSession}
              disabled={updateCaseStatusMutation.isPending}
              data-testid="button-save-session"
            >
              <i className="fas fa-save ml-2"></i>
              {updateCaseStatusMutation.isPending ? 'جاري الحفظ...' : 'حفظ الجلسة'}
            </Button>

            <Button
              variant="secondary"
              className="w-full"
              onClick={() => generateReportMutation.mutate()}
              disabled={generateReportMutation.isPending}
              data-testid="button-generate-report"
            >
              <i className="fas fa-file-medical ml-2"></i>
              {generateReportMutation.isPending ? 'جاري الإنشاء...' : 'إنشاء تقرير'}
            </Button>

            <Button
              variant="destructive"
              className="w-full"
              onClick={handleMarkUrgent}
              disabled={updateCaseStatusMutation.isPending || currentCase?.priority === 'urgent'}
              data-testid="button-mark-urgent"
            >
              <i className="fas fa-exclamation-triangle ml-2"></i>
              {currentCase?.priority === 'urgent' ? 'مصنفة كعاجلة' : 'تصنيف عاجل'}
            </Button>

            <Button
              variant="outline"
              className="w-full"
              data-testid="button-transfer-specialist"
            >
              <i className="fas fa-user-md ml-2"></i>
              تحويل لأخصائي
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Report Modal */}
      <Dialog open={showReportModal} onOpenChange={setShowReportModal}>
        <DialogContent className="max-w-4xl max-h-[80vh] overflow-y-auto" dir="rtl">
          <DialogHeader>
            <DialogTitle>التقرير الطبي المفصل</DialogTitle>
            <DialogDescription>
              التقرير الطبي الشامل للحالة
            </DialogDescription>
          </DialogHeader>

          <div className="bg-white border rounded-lg p-6 text-right" style={{ direction: 'rtl' }}>
            <div className="whitespace-pre-wrap font-mono text-sm leading-relaxed">
              {generatedReport}
            </div>
          </div>

          <div className="flex justify-end gap-2 mt-4">
            <Button
              variant="outline"
              onClick={() => {
                navigator.clipboard.writeText(generatedReport);
                toast({
                  title: "تم النسخ",
                  description: "تم نسخ التقرير إلى الحافظة",
                });
              }}
            >
              <i className="fas fa-copy ml-2"></i>
              نسخ التقرير
            </Button>
            <Button onClick={() => setShowReportModal(false)}>
              إغلاق
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </Card>
  );
}