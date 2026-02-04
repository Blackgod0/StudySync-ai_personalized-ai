import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { FileText, Download, Loader2, CheckCircle } from "lucide-react";
import { format } from "date-fns";
import jsPDF from "jspdf";

interface PerformanceReportGeneratorProps {
  metrics: {
    overallAccuracy: number;
    accuracyTrend: number;
    codingPassRate: number;
    totalStudyHours: number;
    learningVelocity: number;
    examReadiness: { score: number; factors: { name: string; score: number; weight: number }[] };
    totalTests: number;
    totalCodingProblems: number;
  };
  codingSkills: any[];
  testResults: any[];
  studyProgress: any[];
  timeRange: string;
  studentName?: string;
}

export function PerformanceReportGenerator({
  metrics,
  codingSkills,
  testResults,
  studyProgress,
  timeRange,
  studentName = "Student",
}: PerformanceReportGeneratorProps) {
  const [isGenerating, setIsGenerating] = useState(false);
  const [isComplete, setIsComplete] = useState(false);

  const generatePDF = async () => {
    setIsGenerating(true);
    setIsComplete(false);

    try {
      const pdf = new jsPDF("p", "mm", "a4");
      const pageWidth = pdf.internal.pageSize.getWidth();
      const pageHeight = pdf.internal.pageSize.getHeight();
      const margin = 20;
      let yPos = margin;

      // Helper functions
      const addText = (text: string, x: number, y: number, options?: { fontSize?: number; fontStyle?: string; color?: number[] }) => {
        pdf.setFontSize(options?.fontSize || 12);
        if (options?.fontStyle) pdf.setFont("helvetica", options.fontStyle);
        else pdf.setFont("helvetica", "normal");
        if (options?.color) pdf.setTextColor(options.color[0], options.color[1], options.color[2]);
        else pdf.setTextColor(50, 50, 50);
        pdf.text(text, x, y);
      };

      const addLine = (y: number) => {
        pdf.setDrawColor(200, 200, 200);
        pdf.line(margin, y, pageWidth - margin, y);
      };

      const addProgressBar = (x: number, y: number, width: number, progress: number, color: number[]) => {
        // Background
        pdf.setFillColor(230, 230, 230);
        pdf.roundedRect(x, y, width, 6, 2, 2, "F");
        // Progress
        pdf.setFillColor(color[0], color[1], color[2]);
        pdf.roundedRect(x, y, width * (progress / 100), 6, 2, 2, "F");
      };

      // Header with gradient effect
      pdf.setFillColor(124, 58, 237); // Primary purple
      pdf.rect(0, 0, pageWidth, 45, "F");
      
      addText("Performance Report", margin, 20, { fontSize: 24, fontStyle: "bold", color: [255, 255, 255] });
      addText(`Generated for ${studentName}`, margin, 30, { fontSize: 12, color: [220, 220, 255] });
      addText(`Report Period: Last ${timeRange === "7d" ? "7 Days" : timeRange === "30d" ? "30 Days" : "90 Days"}`, margin, 38, { fontSize: 10, color: [200, 200, 255] });
      addText(format(new Date(), "MMMM d, yyyy"), pageWidth - margin - 40, 38, { fontSize: 10, color: [200, 200, 255] });

      yPos = 60;

      // Key Performance Indicators Section
      addText("Key Performance Indicators", margin, yPos, { fontSize: 16, fontStyle: "bold", color: [60, 60, 60] });
      yPos += 10;

      // KPI Cards
      const kpiWidth = (pageWidth - margin * 2 - 15) / 4;
      const kpis = [
        { label: "Test Accuracy", value: `${metrics.overallAccuracy.toFixed(1)}%`, trend: metrics.accuracyTrend },
        { label: "Coding Pass Rate", value: `${metrics.codingPassRate.toFixed(0)}%`, trend: null },
        { label: "Study Hours", value: `${metrics.totalStudyHours.toFixed(1)}h`, trend: null },
        { label: "Exam Readiness", value: `${metrics.examReadiness.score}%`, trend: null },
      ];

      kpis.forEach((kpi, i) => {
        const x = margin + i * (kpiWidth + 5);
        pdf.setFillColor(248, 248, 252);
        pdf.roundedRect(x, yPos, kpiWidth, 25, 3, 3, "F");
        addText(kpi.value, x + 5, yPos + 12, { fontSize: 18, fontStyle: "bold", color: [124, 58, 237] });
        addText(kpi.label, x + 5, yPos + 20, { fontSize: 8, color: [100, 100, 100] });
      });

      yPos += 35;

      // Exam Readiness Breakdown
      addText("Exam Readiness Breakdown", margin, yPos, { fontSize: 16, fontStyle: "bold", color: [60, 60, 60] });
      yPos += 8;

      metrics.examReadiness.factors.forEach((factor) => {
        addText(factor.name, margin, yPos + 5, { fontSize: 10 });
        addText(`${factor.score.toFixed(0)}%`, pageWidth - margin - 15, yPos + 5, { fontSize: 10, color: [100, 100, 100] });
        addProgressBar(margin + 50, yPos + 1, pageWidth - margin * 2 - 70, factor.score, [124, 58, 237]);
        yPos += 10;
      });

      yPos += 10;

      // Topic Mastery Section
      addLine(yPos);
      yPos += 10;
      addText("Topic Mastery", margin, yPos, { fontSize: 16, fontStyle: "bold", color: [60, 60, 60] });
      yPos += 8;

      // Calculate topic scores
      const topicScores: Record<string, { score: number; level: string }> = {};
      const masteryMap: Record<string, number> = { expert: 95, proficient: 80, practicing: 65, learning: 45, beginner: 25 };
      
      codingSkills.forEach((skill) => {
        topicScores[skill.topic] = {
          score: masteryMap[skill.mastery_level] || 25,
          level: skill.mastery_level,
        };
      });

      const sortedTopics = Object.entries(topicScores)
        .sort((a, b) => b[1].score - a[1].score)
        .slice(0, 8);

      if (sortedTopics.length > 0) {
        sortedTopics.forEach(([topic, data], i) => {
          const isStrength = data.score >= 70;
          addText(topic.length > 25 ? topic.slice(0, 22) + "..." : topic, margin, yPos + 5, { fontSize: 10 });
          addText(`${data.score}%`, pageWidth - margin - 15, yPos + 5, { fontSize: 10 });
          addProgressBar(
            margin + 55,
            yPos + 1,
            pageWidth - margin * 2 - 80,
            data.score,
            isStrength ? [34, 197, 94] : [249, 115, 22]
          );
          yPos += 10;
        });
      } else {
        addText("No topic data available yet. Complete more activities to build your skill profile.", margin, yPos + 5, { fontSize: 10, color: [120, 120, 120] });
        yPos += 10;
      }

      yPos += 5;

      // Activity Summary
      addLine(yPos);
      yPos += 10;
      addText("Activity Summary", margin, yPos, { fontSize: 16, fontStyle: "bold", color: [60, 60, 60] });
      yPos += 10;

      const activityData = [
        { label: "Tests Completed", value: metrics.totalTests.toString() },
        { label: "Coding Problems Solved", value: metrics.totalCodingProblems.toString() },
        { label: "Learning Velocity", value: `${metrics.learningVelocity.toFixed(1)} skills/week` },
        { label: "Total Study Sessions", value: studyProgress.length.toString() },
      ];

      const colWidth = (pageWidth - margin * 2) / 2;
      activityData.forEach((item, i) => {
        const x = margin + (i % 2) * colWidth;
        const y = yPos + Math.floor(i / 2) * 12;
        addText(item.label + ":", x, y, { fontSize: 10 });
        addText(item.value, x + 60, y, { fontSize: 10, fontStyle: "bold", color: [124, 58, 237] });
      });

      yPos += 30;

      // Strengths & Areas for Improvement
      addLine(yPos);
      yPos += 10;

      const strengths = sortedTopics.filter(([_, data]) => data.score >= 70).slice(0, 3);
      const weaknesses = sortedTopics.filter(([_, data]) => data.score < 60).slice(0, 3);

      // Two columns
      const halfWidth = (pageWidth - margin * 2 - 10) / 2;

      // Strengths
      pdf.setFillColor(240, 253, 244);
      pdf.roundedRect(margin, yPos, halfWidth, 40, 3, 3, "F");
      addText("💪 Strengths", margin + 5, yPos + 8, { fontSize: 12, fontStyle: "bold", color: [34, 197, 94] });
      
      if (strengths.length > 0) {
        strengths.forEach(([topic], i) => {
          addText(`• ${topic.length > 20 ? topic.slice(0, 17) + "..." : topic}`, margin + 5, yPos + 18 + i * 7, { fontSize: 9 });
        });
      } else {
        addText("Keep practicing to build strengths!", margin + 5, yPos + 20, { fontSize: 9, color: [100, 100, 100] });
      }

      // Areas for Improvement
      pdf.setFillColor(255, 247, 237);
      pdf.roundedRect(margin + halfWidth + 10, yPos, halfWidth, 40, 3, 3, "F");
      addText("📈 Areas to Improve", margin + halfWidth + 15, yPos + 8, { fontSize: 12, fontStyle: "bold", color: [249, 115, 22] });
      
      if (weaknesses.length > 0) {
        weaknesses.forEach(([topic], i) => {
          addText(`• ${topic.length > 20 ? topic.slice(0, 17) + "..." : topic}`, margin + halfWidth + 15, yPos + 18 + i * 7, { fontSize: 9 });
        });
      } else {
        addText("Great job! No weak areas detected.", margin + halfWidth + 15, yPos + 20, { fontSize: 9, color: [100, 100, 100] });
      }

      yPos += 50;

      // AI Recommendations
      addLine(yPos);
      yPos += 10;
      addText("AI-Powered Recommendations", margin, yPos, { fontSize: 16, fontStyle: "bold", color: [60, 60, 60] });
      yPos += 10;

      const recommendations = [];
      if (metrics.overallAccuracy < 70) {
        recommendations.push("Focus on reviewing topics before taking more tests to improve accuracy.");
      }
      if (metrics.codingPassRate < 60) {
        recommendations.push("Practice more coding problems at an easier difficulty level first.");
      }
      if (metrics.totalStudyHours < 5 && timeRange === "30d") {
        recommendations.push("Increase daily study time to at least 30 minutes for better results.");
      }
      if (metrics.examReadiness.score < 50) {
        recommendations.push("Balance your learning across all topics to improve exam readiness.");
      }
      if (recommendations.length === 0) {
        recommendations.push("Great progress! Keep maintaining your current study habits.");
        recommendations.push("Consider challenging yourself with harder problems to accelerate growth.");
      }

      recommendations.forEach((rec, i) => {
        addText(`${i + 1}. ${rec}`, margin, yPos + i * 8, { fontSize: 10 });
      });

      // Footer
      pdf.setFillColor(248, 248, 252);
      pdf.rect(0, pageHeight - 20, pageWidth, 20, "F");
      addText("Generated by StudySync AI", margin, pageHeight - 10, { fontSize: 8, color: [150, 150, 150] });
      addText("www.StudySync.ai", pageWidth - margin - 30, pageHeight - 10, { fontSize: 8, color: [124, 58, 237] });

      // Save the PDF
      const fileName = `performance-report-${format(new Date(), "yyyy-MM-dd")}.pdf`;
      pdf.save(fileName);

      setIsComplete(true);
      setTimeout(() => setIsComplete(false), 3000);
    } catch (error) {
      console.error("Error generating PDF:", error);
    } finally {
      setIsGenerating(false);
    }
  };

  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm" className="gap-2">
          <FileText className="w-4 h-4" />
          Export Report
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <FileText className="w-5 h-5 text-primary" />
            Export Performance Report
          </DialogTitle>
          <DialogDescription>
            Generate a professional PDF report of your learning progress to share with teachers or parents.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-4">
          <div className="bg-secondary/50 rounded-lg p-4 space-y-3">
            <h4 className="font-medium text-sm">Report Includes:</h4>
            <div className="grid grid-cols-2 gap-2 text-sm">
              <div className="flex items-center gap-2">
                <CheckCircle className="w-4 h-4 text-accent" />
                <span>Key Performance Metrics</span>
              </div>
              <div className="flex items-center gap-2">
                <CheckCircle className="w-4 h-4 text-accent" />
                <span>Exam Readiness Score</span>
              </div>
              <div className="flex items-center gap-2">
                <CheckCircle className="w-4 h-4 text-accent" />
                <span>Topic Mastery Levels</span>
              </div>
              <div className="flex items-center gap-2">
                <CheckCircle className="w-4 h-4 text-accent" />
                <span>Activity Summary</span>
              </div>
              <div className="flex items-center gap-2">
                <CheckCircle className="w-4 h-4 text-accent" />
                <span>Strengths & Weaknesses</span>
              </div>
              <div className="flex items-center gap-2">
                <CheckCircle className="w-4 h-4 text-accent" />
                <span>AI Recommendations</span>
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium">Time Period</p>
              <Badge variant="secondary">
                Last {timeRange === "7d" ? "7 Days" : timeRange === "30d" ? "30 Days" : "90 Days"}
              </Badge>
            </div>
          </div>
        </div>

        <div className="flex justify-end gap-2">
          <Button
            onClick={generatePDF}
            disabled={isGenerating}
            className="gap-2"
          >
            {isGenerating ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Generating...
              </>
            ) : isComplete ? (
              <>
                <CheckCircle className="w-4 h-4" />
                Downloaded!
              </>
            ) : (
              <>
                <Download className="w-4 h-4" />
                Download PDF
              </>
            )}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
