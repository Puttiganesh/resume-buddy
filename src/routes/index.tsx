import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useMutation } from "@tanstack/react-query";
import { useRef, useState } from "react";
import { FileText, Loader2, Sparkles, Upload, CheckCircle2, AlertTriangle, Target, Lightbulb, Briefcase } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { analyzeResume, type ResumeAnalysis } from "@/lib/resume.functions";

export const Route = createFileRoute("/")({
  component: Index,
});

function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () => reject(new Error("Failed to read file"));
    reader.readAsDataURL(file);
  });
}

function scoreColor(score: number) {
  if (score >= 80) return "text-emerald-600";
  if (score >= 60) return "text-amber-600";
  return "text-rose-600";
}

function Index() {
  const analyze = useServerFn(analyzeResume);
  const [file, setFile] = useState<File | null>(null);
  const [jobRole, setJobRole] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

  const mutation = useMutation({
    mutationFn: async () => {
      if (!file) throw new Error("Please upload a PDF resume.");
      if (file.type !== "application/pdf") throw new Error("Only PDF files are supported.");
      if (file.size > 10 * 1024 * 1024) throw new Error("File too large (max 10 MB).");
      const dataUrl = await fileToDataUrl(file);
      return analyze({
        data: { fileName: file.name, fileDataUrl: dataUrl, jobRole: jobRole.trim() || undefined },
      });
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const result: ResumeAnalysis | undefined = mutation.data;

  return (
    <div className="min-h-screen bg-gradient-to-b from-background to-muted/30">
      <div className="mx-auto max-w-4xl px-4 py-12 sm:py-16">
        <header className="text-center">
          <div className="mx-auto inline-flex items-center gap-2 rounded-full border bg-card px-3 py-1 text-xs text-muted-foreground">
            <Sparkles className="h-3.5 w-3.5" />
            Powered by AI
          </div>
          <h1 className="mt-4 text-4xl font-bold tracking-tight sm:text-5xl">
            AI Resume Analyzer
          </h1>
          <p className="mx-auto mt-3 max-w-xl text-muted-foreground">
            Upload your resume to get an instant ATS score, missing skills, personalized
            improvements, and job-role matching.
          </p>
        </header>

        <Card className="mt-10">
          <CardHeader>
            <CardTitle>Analyze your resume</CardTitle>
            <CardDescription>PDF only, up to 10 MB.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-5">
            <div>
              <Label htmlFor="resume">Resume (PDF)</Label>
              <div
                onClick={() => inputRef.current?.click()}
                className="mt-2 flex cursor-pointer flex-col items-center justify-center gap-2 rounded-lg border-2 border-dashed border-input bg-muted/30 px-4 py-8 text-center transition hover:bg-muted/50"
              >
                {file ? (
                  <>
                    <FileText className="h-8 w-8 text-primary" />
                    <p className="text-sm font-medium">{file.name}</p>
                    <p className="text-xs text-muted-foreground">
                      {(file.size / 1024).toFixed(0)} KB — click to change
                    </p>
                  </>
                ) : (
                  <>
                    <Upload className="h-8 w-8 text-muted-foreground" />
                    <p className="text-sm font-medium">Click to upload your resume</p>
                    <p className="text-xs text-muted-foreground">PDF, max 10 MB</p>
                  </>
                )}
                <input
                  ref={inputRef}
                  id="resume"
                  type="file"
                  accept="application/pdf"
                  className="hidden"
                  onChange={(e) => setFile(e.target.files?.[0] ?? null)}
                />
              </div>
            </div>

            <div>
              <Label htmlFor="role">Target job role (optional)</Label>
              <Input
                id="role"
                placeholder="e.g. Senior Frontend Engineer"
                value={jobRole}
                onChange={(e) => setJobRole(e.target.value)}
                className="mt-2"
              />
            </div>

            <Button
              size="lg"
              className="w-full"
              disabled={!file || mutation.isPending}
              onClick={() => mutation.mutate()}
            >
              {mutation.isPending ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Analyzing…
                </>
              ) : (
                <>
                  <Sparkles className="mr-2 h-4 w-4" />
                  Analyze Resume
                </>
              )}
            </Button>
          </CardContent>
        </Card>

        {result && (
          <div className="mt-8 space-y-6">
            <Card>
              <CardHeader>
                <CardTitle>ATS Score</CardTitle>
                <CardDescription>
                  How well your resume is likely to pass automated screening.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="flex items-baseline gap-2">
                  <span className={`text-6xl font-bold ${scoreColor(result.ats_score)}`}>
                    {result.ats_score}
                  </span>
                  <span className="text-2xl text-muted-foreground">/ 100</span>
                </div>
                <Progress value={result.ats_score} className="mt-4" />
                <p className="mt-4 text-sm text-muted-foreground">{result.summary}</p>
              </CardContent>
            </Card>

            {result.job_match && (
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Target className="h-5 w-5" />
                    Match for “{result.job_match.role}”
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="flex items-baseline gap-2">
                    <span className={`text-4xl font-bold ${scoreColor(result.job_match.match_score)}`}>
                      {result.job_match.match_score}%
                    </span>
                  </div>
                  <Progress value={result.job_match.match_score} className="mt-3" />
                  <p className="mt-3 text-sm text-muted-foreground">
                    {result.job_match.reasoning}
                  </p>
                </CardContent>
              </Card>
            )}

            <div className="grid gap-6 md:grid-cols-2">
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2 text-emerald-600">
                    <CheckCircle2 className="h-5 w-5" />
                    Strengths
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <ul className="space-y-2 text-sm">
                    {result.strengths.map((s, i) => (
                      <li key={i} className="flex gap-2">
                        <span className="text-emerald-600">•</span>
                        <span>{s}</span>
                      </li>
                    ))}
                  </ul>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2 text-amber-600">
                    <AlertTriangle className="h-5 w-5" />
                    Weaknesses
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <ul className="space-y-2 text-sm">
                    {result.weaknesses.map((s, i) => (
                      <li key={i} className="flex gap-2">
                        <span className="text-amber-600">•</span>
                        <span>{s}</span>
                      </li>
                    ))}
                  </ul>
                </CardContent>
              </Card>
            </div>

            <Card>
              <CardHeader>
                <CardTitle>Missing Skills</CardTitle>
                <CardDescription>Consider adding these to strengthen your profile.</CardDescription>
              </CardHeader>
              <CardContent>
                {result.missing_skills.length === 0 ? (
                  <p className="text-sm text-muted-foreground">No critical gaps detected.</p>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    {result.missing_skills.map((s, i) => (
                      <Badge key={i} variant="secondary">
                        {s}
                      </Badge>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Lightbulb className="h-5 w-5" />
                  Improvement Suggestions
                </CardTitle>
              </CardHeader>
              <CardContent>
                <ol className="space-y-3 text-sm">
                  {result.improvements.map((s, i) => (
                    <li key={i} className="flex gap-3">
                      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-semibold text-primary">
                        {i + 1}
                      </span>
                      <span>{s}</span>
                    </li>
                  ))}
                </ol>
              </CardContent>
            </Card>

            {result.suggested_roles.length > 0 && (
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Briefcase className="h-5 w-5" />
                    Suggested Roles
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="flex flex-wrap gap-2">
                    {result.suggested_roles.map((r, i) => (
                      <Badge key={i}>{r}</Badge>
                    ))}
                  </div>
                </CardContent>
              </Card>
            )}

            <Card>
              <CardHeader>
                <CardTitle>Extracted Details</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 text-sm">
                <div className="grid gap-2 sm:grid-cols-3">
                  <div>
                    <p className="text-xs text-muted-foreground">Name</p>
                    <p className="font-medium">{result.extracted.name ?? "—"}</p>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">Email</p>
                    <p className="font-medium">{result.extracted.email ?? "—"}</p>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">Years of experience</p>
                    <p className="font-medium">{result.extracted.years_experience ?? "—"}</p>
                  </div>
                </div>
                <Separator />
                <div>
                  <p className="text-xs text-muted-foreground">Top skills</p>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {result.extracted.top_skills.map((s, i) => (
                      <Badge key={i} variant="outline">
                        {s}
                      </Badge>
                    ))}
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        )}

        <footer className="mt-16 text-center text-xs text-muted-foreground">
          Your resume is sent securely to the AI for analysis and is not stored.
        </footer>
      </div>
    </div>
  );
}
