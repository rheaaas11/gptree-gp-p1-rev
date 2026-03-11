import { useState, useRef } from "react";
import { Button } from "@/src/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/src/components/ui/card";
import { Input } from "@/src/components/ui/input";
import { GoogleGenAI } from "@google/genai";
import Markdown from "react-markdown";
import { Loader2, UploadCloud, Video, Link as LinkIcon, Youtube, FileVideo, Mic } from "lucide-react";
import { Banner } from "../components/Banner";
import { db, auth, collection, addDoc, serverTimestamp } from "@/src/firebase";

export function VideoAnalyzer() {
  const [file, setFile] = useState<File | null>(null);
  const [url, setUrl] = useState("");
  const [analysis, setAnalysis] = useState("");
  const [loading, setLoading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      setFile(e.target.files[0]);
      setUrl(""); // Clear URL if file is selected
    }
  };

  const handleUrlChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setUrl(e.target.value);
    if (e.target.value) {
      setFile(null); // Clear file if URL is entered
    }
  };

  const handleAnalyze = async () => {
    if (!file && !url) return;
    setLoading(true);
    setAnalysis("");
    try {
      const apiKey = process.env.GEMINI_API_KEY || import.meta.env.VITE_GEMINI_API_KEY;
      const ai = new GoogleGenAI({ apiKey });
      
      if (file) {
        // Convert file to base64
        const reader = new FileReader();
        reader.readAsDataURL(file);
        reader.onload = async () => {
          try {
            const base64Data = (reader.result as string).split(',')[1];
            
            const response = await ai.models.generateContent({
              model: "gemini-3-flash-preview",
              contents: {
                parts: [
                  {
                    inlineData: {
                      data: base64Data,
                      mimeType: file.type,
                    },
                  },
                  {
                    text: `Analyze this video clip (speech, debate, policy announcement, lecture).
                    STRICT INSTRUCTIONS:
                    1. Use ONLY information explicitly present in the video.
                    2. Do NOT generate or hallucinate any external information.
                    3. If the video does not contain the requested information, state that clearly.
                    
                    Extract the following structured summary useful for essay evidence:
                    1. Key arguments
                    2. Important quotes
                    3. Statistics mentioned
                    4. Policy ideas
                    5. Rhetorical strategies used.`,
                  },
                ],
              },
            });
            const resultText = response.text || "No analysis generated.";
            setAnalysis(resultText);

            // Save to history
            if (auth.currentUser && !auth.currentUser.isAnonymous) {
              await addDoc(collection(db, "history"), {
                userId: auth.currentUser.uid,
                tool: "Video Analyzer",
                query: `Uploaded file: ${file.name}`,
                result: resultText.substring(0, 200) + "...",
                timestamp: serverTimestamp()
              });
            }

          } catch (error) {
            console.error(error);
            if (error instanceof Error && error.message.includes("429")) {
              setAnalysis("You have exceeded the Gemini API rate limit. Please wait a moment and try again.");
            } else {
              setAnalysis("Error generating analysis. Please try again.");
            }
          } finally {
            setLoading(false);
          }
        };
        reader.onerror = () => {
          setAnalysis("Error reading file.");
          setLoading(false);
        };
      } else if (url) {
        const response = await ai.models.generateContent({
          model: "gemini-3-flash-preview",
          contents: `Analyze the video or content at this link: ${url}
          Extract the following structured summary useful for essay evidence:
          1. Key arguments
          2. Important quotes
          3. Statistics mentioned
          4. Policy ideas
          5. Rhetorical strategies used.`,
          config: {
            tools: [{ googleSearch: {} }]
          }
        });
        const resultText = response.text || "No analysis generated.";
        setAnalysis(resultText);

        // Save to history
        if (auth.currentUser && !auth.currentUser.isAnonymous) {
          await addDoc(collection(db, "history"), {
            userId: auth.currentUser.uid,
            tool: "Video Analyzer",
            query: url,
            result: resultText.substring(0, 200) + "...",
            timestamp: serverTimestamp()
          });
        }

        setLoading(false);
      }

    } catch (error) {
      console.error(error);
      if (error instanceof Error && error.message.includes("429")) {
        setAnalysis("You have exceeded the Gemini API rate limit. Please wait a moment and try again.");
      } else {
        setAnalysis("Error generating analysis. Please try again.");
      }
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <Banner 
        title="Video Analyzer"
        description="Extract key arguments, quotes, and statistics from speeches, debates, or lectures."
        icon={<Video className="w-5 h-5 text-white" />}
        gradientClass="from-emerald-600 to-teal-600"
      />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card className="h-[450px] bg-white border-slate-100 shadow-sm rounded-2xl">
          <CardHeader className="pb-2">
            <CardTitle className="font-display text-lg">Media Source</CardTitle>
          </CardHeader>
          <CardContent className="flex-1 flex flex-col gap-3 p-4">
            
            <div className="space-y-1">
              <label className="text-xs font-medium text-slate-700">Video Link</label>
              <div className="relative flex-1">
                <LinkIcon className="absolute left-3 top-1/2 -translate-y-1/2 h-3 w-3 text-slate-400" />
                <Input 
                  placeholder="https://youtube.com/watch?v=..." 
                  value={url}
                  onChange={handleUrlChange}
                  className="pl-8 p-3 bg-slate-50 rounded-lg border-slate-100 text-sm"
                />
              </div>
            </div>

            <div className="relative flex items-center py-1">
              <div className="flex-grow border-t border-slate-100"></div>
              <span className="flex-shrink-0 mx-3 text-slate-400 text-[10px]">OR</span>
              <div className="flex-grow border-t border-slate-100"></div>
            </div>

            <div className="flex-1 flex flex-col justify-center items-center p-4 border-2 border-dashed border-slate-100 rounded-xl bg-slate-50">
              <input
                type="file"
                accept="video/*,audio/*"
                className="hidden"
                ref={fileInputRef}
                onChange={handleFileChange}
              />
              {file ? (
                <div className="text-center space-y-2">
                  <div className="mx-auto w-12 h-12 bg-indigo-50 text-indigo-600 rounded-full flex items-center justify-center">
                    <Video className="w-6 h-6" />
                  </div>
                  <div>
                    <p className="font-medium text-slate-900 text-xs">{file.name}</p>
                    <p className="text-[10px] text-slate-500">{(file.size / 1024 / 1024).toFixed(2)} MB</p>
                  </div>
                  <Button variant="outline" onClick={() => setFile(null)} className="rounded-lg text-xs h-8">Remove</Button>
                </div>
              ) : (
                <div className="text-center space-y-2 cursor-pointer" onClick={() => fileInputRef.current?.click()}>
                  <div className="mx-auto w-12 h-12 bg-slate-100 text-slate-400 rounded-full flex items-center justify-center hover:bg-slate-200 transition-colors">
                    <UploadCloud className="w-6 h-6" />
                  </div>
                  <div>
                    <p className="font-medium text-slate-900 text-xs">Click to upload or drag and drop</p>
                    <p className="text-[10px] text-slate-500">MP4, WebM, MP3, WAV</p>
                  </div>
                </div>
              )}
            </div>
            
            <Button onClick={handleAnalyze} disabled={loading || (!file && !url)} className="w-full bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg py-2 text-sm">
              {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Analyze Media
            </Button>
          </CardContent>
        </Card>

        <Card className="flex flex-col h-[450px] overflow-hidden rounded-2xl border-slate-100 shadow-sm">
          <CardHeader className="border-b border-slate-100 pb-2">
            <CardTitle className="font-display text-lg">Extracted Insights</CardTitle>
          </CardHeader>
          <CardContent className="flex-1 overflow-y-auto p-4">
            {analysis ? (
              <div className="prose prose-sm prose-slate max-w-none">
                <Markdown>{analysis}</Markdown>
              </div>
            ) : (
              <div className="h-full flex items-center justify-center text-slate-400 text-xs text-center">
                Your extracted insights will appear here once you provide a source and analyze.
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
