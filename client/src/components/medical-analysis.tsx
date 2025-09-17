import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";

interface MedicalAnalysisProps {
  caseId: string | null;
}

export default function MedicalAnalysis({ caseId }: MedicalAnalysisProps) {
  // Fetch medical analysis for current case
  const { data: analysisResults, isLoading } = useQuery<any[]>({
    queryKey: ["/api/analysis", caseId],
    enabled: !!caseId,
    refetchInterval: 5000, // Refresh every 5 seconds
  });

  if (!caseId) {
    return (
      <Card className="medical-card">
        <CardHeader>
          <h3 className="text-xl font-semibold text-primary">التحليل الطبي الذكي</h3>
          <p className="text-sm text-muted-foreground">النتائج المستخرجة من النماذج الطبية المختلفة</p>
        </CardHeader>
        <CardContent>
          <div className="text-center py-8 text-muted-foreground">
            <i className="fas fa-chart-line text-2xl mb-2"></i>
            <p>لا توجد حالة نشطة للتحليل</p>
          </div>
        </CardContent>
      </Card>
    );
  }

  const getLatestAnalysis = (type: string) => {
    if (!analysisResults || analysisResults.length === 0) return null;
    return analysisResults.find((analysis: any) => 
      analysis.analysisType === type || analysis.analysisType === 'complete'
    );
  };

  const completeAnalysis = getLatestAnalysis('complete');
  const clinicalBertResults = completeAnalysis?.analysisResult?.clinicalBert;
  const med7Results = completeAnalysis?.analysisResult?.med7;
  const hpoResults = completeAnalysis?.analysisResult?.hpo;

  return (
    <Card className="medical-card">
      <CardHeader>
        <h3 className="text-xl font-semibold text-primary" data-testid="heading-medical-analysis">التحليل الطبي الذكي</h3>
        <p className="text-sm text-muted-foreground">النتائج المستخرجة من النماذج الطبية المختلفة</p>
      </CardHeader>
      
      <CardContent className="space-y-6">
        {isLoading ? (
          <div className="space-y-4">
            <Skeleton className="h-24 w-full" />
            <Skeleton className="h-24 w-full" />
            <Skeleton className="h-24 w-full" />
          </div>
        ) : (
          <>
            {/* ClinicalBERT Analysis */}
            <div className="border border-border rounded-lg p-4 analysis-card">
              <div className="flex items-center mb-3">
                <div className="w-8 h-8 bg-blue-100 text-blue-600 rounded-full flex items-center justify-center ml-3">
                  <i className="fas fa-brain text-sm"></i>
                </div>
                <div>
                  <h4 className="font-semibold text-blue-600" data-testid="heading-clinical-bert">ClinicalBERT Analysis</h4>
                  <p className="text-xs text-muted-foreground">تحليل النص الطبي والسياق الإكلينيكي</p>
                </div>
              </div>
              <div className="bg-blue-50 rounded-md p-3">
                {clinicalBertResults ? (
                  <>
                    <p className="text-sm text-blue-800 font-medium">المفاهيم المستخرجة:</p>
                    <div className="flex flex-wrap gap-2 mt-2" data-testid="clinical-bert-concepts">
                      {clinicalBertResults.concepts?.map((concept: string, index: number) => (
                        <Badge key={index} variant="secondary" className="bg-blue-200 text-blue-800">
                          {concept}
                        </Badge>
                      )) || <span className="text-sm text-blue-700">لم يتم استخراج مفاهيم</span>}
                    </div>
                    {clinicalBertResults.clinical_context && (
                      <p className="text-xs text-blue-700 mt-2">
                        <strong>السياق الطبي:</strong> {clinicalBertResults.clinical_context}
                      </p>
                    )}
                    {clinicalBertResults.confidence && (
                      <p className="text-xs text-blue-700 mt-1">
                        <strong>مستوى الثقة:</strong> {Math.round(clinicalBertResults.confidence * 100)}%
                      </p>
                    )}
                  </>
                ) : (
                  <p className="text-sm text-blue-800">لا توجد بيانات تحليل متاحة بعد</p>
                )}
              </div>
            </div>
            
            {/* Med7 NLP Results */}
            <div className="border border-border rounded-lg p-4 analysis-card">
              <div className="flex items-center mb-3">
                <div className="w-8 h-8 bg-green-100 text-green-600 rounded-full flex items-center justify-center ml-3">
                  <i className="fas fa-pills text-sm"></i>
                </div>
                <div>
                  <h4 className="font-semibold text-green-600" data-testid="heading-med7">Med7 NLP</h4>
                  <p className="text-xs text-muted-foreground">استخراج معلومات الأدوية والجرعات</p>
                </div>
              </div>
              <div className="bg-green-50 rounded-md p-3">
                {med7Results && med7Results.medications?.length > 0 ? (
                  <>
                    <p className="text-sm text-green-800 font-medium">الأدوية المستخرجة:</p>
                    <div className="mt-2 space-y-2" data-testid="med7-medications">
                      {med7Results.medications.map((med: any, index: number) => (
                        <div key={index} className="bg-white rounded p-2 border border-green-200">
                          {med.drug && <p className="text-sm font-medium text-green-800">الدواء: {med.drug}</p>}
                          <div className="flex flex-wrap gap-2 mt-1">
                            {med.strength && <Badge variant="outline" className="text-xs">الجرعة: {med.strength}</Badge>}
                            {med.route && <Badge variant="outline" className="text-xs">الطريق: {med.route}</Badge>}
                            {med.frequency && <Badge variant="outline" className="text-xs">التكرار: {med.frequency}</Badge>}
                            {med.duration && <Badge variant="outline" className="text-xs">المدة: {med.duration}</Badge>}
                          </div>
                        </div>
                      ))}
                    </div>
                  </>
                ) : (
                  <p className="text-sm text-green-800">لم يتم ذكر أدوية في المحادثة</p>
                )}
              </div>
            </div>
            
            {/* HPO Classification */}
            <div className="border border-border rounded-lg p-4 analysis-card">
              <div className="flex items-center mb-3">
                <div className="w-8 h-8 bg-purple-100 text-purple-600 rounded-full flex items-center justify-center ml-3">
                  <i className="fas fa-sitemap text-sm"></i>
                </div>
                <div>
                  <h4 className="font-semibold text-purple-600" data-testid="heading-hpo">HPO Ontology</h4>
                  <p className="text-xs text-muted-foreground">تصنيف الأعراض والظواهر الطبية</p>
                </div>
              </div>
              <div className="bg-purple-50 rounded-md p-3">
                {hpoResults && hpoResults.matched_terms?.length > 0 ? (
                  <>
                    <p className="text-sm text-purple-800 font-medium">التصنيفات المطابقة:</p>
                    <div className="mt-2 space-y-2" data-testid="hpo-terms">
                      {hpoResults.matched_terms.slice(0, 5).map((term: any, index: number) => (
                        <div key={index} className="flex justify-between items-center">
                          <span className="text-sm text-purple-700">{term.hpo_id} - {term.label}</span>
                          <Badge variant="secondary" className="bg-purple-200 text-purple-800 text-xs">
                            {Math.round(term.confidence * 100)}%
                          </Badge>
                        </div>
                      ))}
                    </div>
                    {hpoResults.phenotype_categories && hpoResults.phenotype_categories.length > 0 && (
                      <div className="mt-3">
                        <p className="text-sm text-purple-800 font-medium">فئات الأعراض:</p>
                        <div className="flex flex-wrap gap-1 mt-1">
                          {hpoResults.phenotype_categories.map((category: string, index: number) => (
                            <Badge key={index} variant="outline" className="text-xs text-purple-700">
                              {category}
                            </Badge>
                          ))}
                        </div>
                      </div>
                    )}
                  </>
                ) : (
                  <p className="text-sm text-purple-800">لا توجد تصنيفات مطابقة بعد</p>
                )}
              </div>
            </div>
          </>
        )}
      </CardContent>
    </Card>
  );
}
