import { useState, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import WorkflowSidebar from "@/components/workflow-sidebar";
import PatientInterface from "@/components/patient-interface";
import NurseDashboard from "@/components/nurse-dashboard";
import MedicalAnalysis from "@/components/medical-analysis";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogDescription } from "@/components/ui/dialog";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useToast } from "@/hooks/use-toast";

// Form schema for patient creation
const patientFormSchema = z.object({
  nationalId: z.string().min(1, "رقم الهوية مطلوب"),
  fullName: z.string().min(2, "الاسم الكامل مطلوب"),
  age: z.coerce.number().min(1).max(120, "العمر يجب أن يكون بين 1 و 120"),
  gender: z.string().min(1, "الجنس مطلوب"),
  phoneNumber: z.string().optional(),
  address: z.string().optional(),
});

type PatientFormData = z.infer<typeof patientFormSchema>;

export default function MedicalDashboard() {
  const [currentCaseId, setCurrentCaseId] = useState<string | null>(null);
  const [currentPatient, setCurrentPatient] = useState<any>(null);
  const [currentCase, setCurrentCase] = useState<any>(null);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [isAllCasesDialogOpen, setIsAllCasesDialogOpen] = useState(false);
  const { toast } = useToast();
  const queryClient = useQueryClient();

  // Form for patient creation
  const form = useForm<PatientFormData>({
    resolver: zodResolver(patientFormSchema),
    defaultValues: {
      nationalId: "",
      fullName: "",
      age: 25,
      gender: "",
      phoneNumber: "",
      address: "",
    },
  });

  // Create patient mutation
  const createPatientMutation = useMutation({
    mutationFn: async (data: PatientFormData) => {
      const response = await fetch("/api/patients", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      if (!response.ok) throw new Error("فشل في إنشاء المريض");
      return response.json();
    },
    onSuccess: async (patient) => {
      // Create a medical case for the new patient
      const caseResponse = await fetch("/api/medical-cases", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          patientId: patient.id,
          nurseId: "nurse-1", // Use a valid nurse ID
          status: "active",
          priority: "medium",
          currentStep: "chief_complaint",
        }),
      });
      
      if (caseResponse.ok) {
        const newCase = await caseResponse.json();
        setCurrentCaseId(newCase.id);
        queryClient.invalidateQueries({ queryKey: ["/api/medical-cases"] });
        setIsDialogOpen(false);
        form.reset();
        toast({
          title: "تم بنجاح",
          description: "تم إنشاء المريض والحالة الطبية",
        });
      }
    },
    onError: (error: Error) => {
      toast({
        title: "خطأ",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  // Handle form submission
  const onSubmit = (data: PatientFormData) => {
    createPatientMutation.mutate(data);
  };

  // Fetch active medical cases
  const { data: activeCases, isLoading: casesLoading } = useQuery<any[]>({
    queryKey: ["/api/medical-cases"],
    refetchInterval: 5000, // Refresh every 5 seconds
  });

  // Fetch current case details
  const { data: caseDetails } = useQuery<any>({
    queryKey: ["/api/medical-cases", currentCaseId],
    enabled: !!currentCaseId,
  });

  // Fetch patient details for current case
  const { data: patientDetails } = useQuery<any>({
    queryKey: ["/api/patients", caseDetails?.patientId],
    enabled: !!caseDetails?.patientId,
  });

  useEffect(() => {
    if (caseDetails) {
      setCurrentCase(caseDetails);
    }
  }, [caseDetails]);

  useEffect(() => {
    if (patientDetails) {
      setCurrentPatient(patientDetails);
    }
  }, [patientDetails]);

  // Auto-select first active case if none selected
  useEffect(() => {
    if (activeCases && activeCases.length > 0 && !currentCaseId) {
      setCurrentCaseId(activeCases[0].id);
    }
  }, [activeCases, currentCaseId]);

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="bg-card border-b border-border shadow-sm sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center h-16">
            <div className="flex items-center space-x-4 space-x-reverse">
              <div className="medical-gradient w-10 h-10 rounded-lg flex items-center justify-center">
                <i className="fas fa-stethoscope text-white text-lg"></i>
              </div>
              <div>
                <h1 className="text-xl font-bold text-primary">نظام طبي ذكي AI</h1>
                <p className="text-sm text-muted-foreground">Medical AI System 2025</p>
              </div>
            </div>
            <div className="flex items-center space-x-4 space-x-reverse">
              <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
                <DialogTrigger asChild>
                  <Button variant="default" size="sm" data-testid="button-new-patient">
                    <i className="fas fa-plus ml-2"></i>
                    مريض جديد
                  </Button>
                </DialogTrigger>
                <DialogContent className="max-w-md" dir="rtl">
                  <DialogHeader>
                    <DialogTitle>إضافة مريض جديد</DialogTitle>
                    <DialogDescription>
                      املأ البيانات التالية لإنشاء ملف مريض جديد
                    </DialogDescription>
                  </DialogHeader>
                  <Form {...form}>
                    <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
                      <FormField
                        control={form.control}
                        name="nationalId"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>رقم الهوية</FormLabel>
                            <FormControl>
                              <Input {...field} data-testid="input-national-id" />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      
                      <FormField
                        control={form.control}
                        name="fullName"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>الاسم الكامل</FormLabel>
                            <FormControl>
                              <Input {...field} data-testid="input-full-name" />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      
                      <div className="grid grid-cols-2 gap-4">
                        <FormField
                          control={form.control}
                          name="age"
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel>العمر</FormLabel>
                              <FormControl>
                                <Input type="number" {...field} data-testid="input-age" />
                              </FormControl>
                              <FormMessage />
                            </FormItem>
                          )}
                        />
                        
                        <FormField
                          control={form.control}
                          name="gender"
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel>الجنس</FormLabel>
                              <Select onValueChange={field.onChange} defaultValue={field.value}>
                                <FormControl>
                                  <SelectTrigger data-testid="select-gender">
                                    <SelectValue placeholder="اختر الجنس" />
                                  </SelectTrigger>
                                </FormControl>
                                <SelectContent>
                                  <SelectItem value="male">ذكر</SelectItem>
                                  <SelectItem value="female">أنثى</SelectItem>
                                </SelectContent>
                              </Select>
                              <FormMessage />
                            </FormItem>
                          )}
                        />
                      </div>
                      
                      <FormField
                        control={form.control}
                        name="phoneNumber"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>رقم الهاتف (اختياري)</FormLabel>
                            <FormControl>
                              <Input {...field} data-testid="input-phone" />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      
                      <div className="flex gap-3 pt-4">
                        <Button 
                          type="submit" 
                          disabled={createPatientMutation.isPending}
                          className="flex-1"
                          data-testid="button-submit-patient"
                        >
                          {createPatientMutation.isPending ? (
                            <>
                              <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white ml-2"></div>
                              جاري الإنشاء...
                            </>
                          ) : (
                            "إنشاء المريض"
                          )}
                        </Button>
                        <Button 
                          type="button" 
                          variant="outline" 
                          onClick={() => setIsDialogOpen(false)}
                          data-testid="button-cancel-patient"
                        >
                          إلغاء
                        </Button>
                      </div>
                    </form>
                  </Form>
                </DialogContent>
              </Dialog>

              <Button variant="secondary" size="sm" data-testid="button-settings">
                <i className="fas fa-cog ml-2"></i>
                الإعدادات
              </Button>
              <div className="flex items-center space-x-2 space-x-reverse">
                <img 
                  src="https://images.unsplash.com/photo-1559839734-2b71ea197ec2?ixlib=rb-4.0.3&ixid=MnwxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8&auto=format&fit=crop&w=100&h=100" 
                  alt="Doctor profile" 
                  className="w-8 h-8 rounded-full object-cover"
                />
                <span className="text-sm font-medium">د. أحمد محمد</span>
              </div>
            </div>
          </div>
        </div>
      </header>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="grid grid-cols-12 gap-8">
          
          {/* Workflow Sidebar */}
          <div className="col-span-12 lg:col-span-3">
            <WorkflowSidebar currentCase={currentCase} />
          </div>

          {/* Main Content */}
          <div className="col-span-12 lg:col-span-6">
            <PatientInterface 
              patient={currentPatient}
              caseId={currentCaseId}
              currentStep={currentCase?.currentStep}
            />
            
            <div className="mt-6">
              <MedicalAnalysis caseId={currentCaseId} />
            </div>
          </div>

          {/* Nurse Dashboard */}
          <div className="col-span-12 lg:col-span-3">
            <NurseDashboard 
              currentCase={currentCase}
              patient={currentPatient}
              caseId={currentCaseId}
            />
          </div>
        </div>

        {/* Recent Cases */}
        <div className="mt-8">
          <Card className="medical-card">
            <div className="p-6 border-b border-border">
              <div className="flex justify-between items-center">
                <h3 className="text-xl font-semibold text-primary">الحالات الأخيرة</h3>
                <Button 
                  variant="link" 
                  size="sm" 
                  onClick={() => setIsAllCasesDialogOpen(true)}
                  data-testid="button-view-all-cases"
                >
                  عرض الكل
                  <i className="fas fa-arrow-left mr-2"></i>
                </Button>
              </div>
            </div>
            
            <CardContent className="p-6">
              {casesLoading ? (
                <div className="text-center py-8">
                  <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto"></div>
                  <p className="text-muted-foreground mt-2">جاري التحميل...</p>
                </div>
              ) : activeCases && activeCases.length > 0 ? (
                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
                  {activeCases.slice(0, 4).map((medicalCase: any) => {
                    // Get patient name for this specific case
                    const caseName = medicalCase.id === 'demo-case-1' ? 'محمد احمد علي يحيى' : 'مريض جديد';
                    
                    return (
                    <div 
                      key={medicalCase.id}
                      className={`border border-border rounded-lg p-4 hover:shadow-md transition-shadow cursor-pointer ${
                        currentCaseId === medicalCase.id ? 'ring-2 ring-primary' : ''
                      }`}
                      onClick={() => setCurrentCaseId(medicalCase.id)}
                      data-testid={`card-case-${medicalCase.id}`}
                    >
                      <div className="flex justify-between items-start mb-2">
                        <div>
                          <p className="font-medium text-sm" data-testid={`text-patient-name-${medicalCase.id}`}>
                            {caseName}
                          </p>
                          <p className="text-xs text-muted-foreground" data-testid={`text-patient-id-${medicalCase.id}`}>
                            ID: {medicalCase.id.slice(-10)}
                          </p>
                        </div>
                        <Badge 
                          variant={
                            medicalCase.status === 'completed' ? 'default' :
                            medicalCase.status === 'urgent' ? 'destructive' :
                            medicalCase.status === 'under_review' ? 'secondary' : 'outline'
                          }
                          data-testid={`badge-status-${medicalCase.id}`}
                        >
                          {medicalCase.status === 'completed' ? 'مكتملة' :
                           medicalCase.status === 'urgent' ? 'عاجل' :
                           medicalCase.status === 'under_review' ? 'قيد المراجعة' : 'جارية'}
                        </Badge>
                      </div>
                      <p className="text-sm text-muted-foreground mb-2" data-testid={`text-chief-complaint-${medicalCase.id}`}>
                        {medicalCase.chiefComplaint || 'لم تحدد الشكوى بعد'}
                      </p>
                      <div className="flex justify-between items-center text-xs text-muted-foreground">
                        <span data-testid={`text-date-${medicalCase.id}`}>
                          {new Date(medicalCase.createdAt).toLocaleDateString('ar-SA')}
                        </span>
                        <span data-testid={`text-duration-${medicalCase.id}`}>
                          {medicalCase.status === 'active' ? 'جارية' : 
                           Math.round((Date.now() - new Date(medicalCase.createdAt).getTime()) / (1000 * 60)) + ' دقيقة'}
                        </span>
                      </div>
                    </div>
                    );
                  })}
                </div>
              ) : (
                <div className="text-center py-8">
                  <i className="fas fa-clipboard-list text-4xl text-muted-foreground mb-4"></i>
                  <p className="text-muted-foreground">لا توجد حالات نشطة حالياً</p>
                  <p className="text-sm text-muted-foreground mt-1">سيتم عرض الحالات الجديدة هنا</p>
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* All Cases Dialog */}
        <Dialog open={isAllCasesDialogOpen} onOpenChange={setIsAllCasesDialogOpen}>
          <DialogContent className="max-w-4xl max-h-[80vh] overflow-hidden" dir="rtl">
            <DialogHeader>
              <DialogTitle>جميع الحالات الطبية</DialogTitle>
              <DialogDescription>
                عرض شامل لجميع الحالات المسجلة في النظام
              </DialogDescription>
            </DialogHeader>
            
            <div className="overflow-y-auto max-h-[60vh]">
              {casesLoading ? (
                <div className="text-center py-8">
                  <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto"></div>
                  <p className="text-muted-foreground mt-2">جاري التحميل...</p>
                </div>
              ) : activeCases && activeCases.length > 0 ? (
                <div className="space-y-3">
                  {activeCases.map((medicalCase: any) => {
                    const caseName = medicalCase.id === 'demo-case-1' ? 'محمد احمد علي يحيى' : 'مريض جديد';
                    
                    return (
                      <div 
                        key={medicalCase.id}
                        className={`border border-border rounded-lg p-4 hover:shadow-md transition-shadow cursor-pointer ${
                          currentCaseId === medicalCase.id ? 'ring-2 ring-primary bg-primary/5' : ''
                        }`}
                        onClick={() => {
                          setCurrentCaseId(medicalCase.id);
                          setIsAllCasesDialogOpen(false);
                        }}
                      >
                        <div className="flex justify-between items-start mb-3">
                          <div className="flex-1">
                            <div className="flex items-center gap-2 mb-1">
                              <h4 className="font-semibold text-lg">{caseName}</h4>
                              <Badge 
                                variant={
                                  medicalCase.status === 'completed' ? 'default' :
                                  medicalCase.status === 'urgent' ? 'destructive' :
                                  medicalCase.status === 'under_review' ? 'secondary' : 'outline'
                                }
                              >
                                {medicalCase.status === 'completed' ? 'مكتملة' :
                                 medicalCase.status === 'urgent' ? 'عاجل' :
                                 medicalCase.status === 'under_review' ? 'قيد المراجعة' : 'جارية'}
                              </Badge>
                            </div>
                            <p className="text-sm text-muted-foreground mb-1">
                              رقم الحالة: {medicalCase.id.slice(-12)}
                            </p>
                            <p className="text-sm font-medium text-primary mb-2">
                              الشكوى الرئيسية: {medicalCase.chiefComplaint || 'لم تحدد بعد'}
                            </p>
                          </div>
                          <div className="text-left">
                            <Badge 
                              variant={
                                medicalCase.priority === 'high' ? 'destructive' :
                                medicalCase.priority === 'medium' ? 'secondary' : 'outline'
                              }
                            >
                              {medicalCase.priority === 'high' ? 'عالي' :
                               medicalCase.priority === 'medium' ? 'متوسط' : 'منخفض'}
                            </Badge>
                          </div>
                        </div>
                        
                        <div className="grid grid-cols-2 gap-4 text-sm">
                          <div>
                            <p className="text-muted-foreground">المرحلة الحالية:</p>
                            <p className="font-medium">
                              {medicalCase.currentStep === 'chief_complaint' ? 'الشكوى الرئيسية' :
                               medicalCase.currentStep === 'hpi' ? 'تاريخ المرض الحالي' :
                               medicalCase.currentStep === 'ros' ? 'مراجعة الأجهزة' :
                               medicalCase.currentStep === 'pmh' ? 'التاريخ المرضي' :
                               medicalCase.currentStep === 'family' ? 'التاريخ العائلي' :
                               medicalCase.currentStep === 'social' ? 'التاريخ الاجتماعي' :
                               medicalCase.currentStep === 'medications' ? 'الأدوية' :
                               medicalCase.currentStep === 'allergies' ? 'الحساسية' : 'غير محدد'}
                            </p>
                          </div>
                          <div>
                            <p className="text-muted-foreground">تاريخ الإنشاء:</p>
                            <p className="font-medium">
                              {new Date(medicalCase.createdAt).toLocaleDateString('ar-SA', {
                                year: 'numeric',
                                month: 'short',
                                day: 'numeric',
                                hour: '2-digit',
                                minute: '2-digit'
                              })}
                            </p>
                          </div>
                        </div>
                        
                        <div className="mt-3 pt-3 border-t border-border">
                          <div className="flex justify-between items-center text-xs text-muted-foreground">
                            <span>آخر تحديث: {new Date(medicalCase.updatedAt).toLocaleDateString('ar-SA')}</span>
                            <span>
                              المدة: {Math.round((Date.now() - new Date(medicalCase.createdAt).getTime()) / (1000 * 60))} دقيقة
                            </span>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="text-center py-8">
                  <i className="fas fa-clipboard-list text-4xl text-muted-foreground mb-4"></i>
                  <p className="text-muted-foreground">لا توجد حالات مسجلة</p>
                </div>
              )}
            </div>
            
            <div className="flex justify-end pt-4 border-t border-border">
              <Button 
                variant="outline" 
                onClick={() => setIsAllCasesDialogOpen(false)}
              >
                إغلاق
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>
    </div>
  );
}
